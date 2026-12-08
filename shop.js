(() => {
  document.addEventListener('contextmenu', e => { if (!e.target.closest('input, textarea')) e.preventDefault(); });
  const $ = id => document.getElementById(id);

  // ── Product switcher ──
  const PRODUCTS = {
    ragemp: { tagline: 'Best free rage:mp cheat', title: 'monolith' },
    cs2:    { tagline: 'Best free cs2 cheat',     title: 'monolith' },
  };
  let activeProduct = 'ragemp';

  document.querySelectorAll('.product-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = btn.dataset.product;
      if (p === activeProduct) return;
      activeProduct = p;
      document.querySelectorAll('.product-btn').forEach(b => {
        const on = b.dataset.product === p;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', String(on));
      });
      const info = PRODUCTS[p] || {};
      const tagline = $('shop-tagline');
      if (tagline) tagline.textContent = info.tagline || '';
    });
  });
  const shop = $('shop'), seg = $('shop-plans'), err = $('shop-err');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const STORE = 'opcode-order', PAID = 'opcode-paid';
  let cfg = null, plan = null, order = null, pollTimer = null, tickTimer = null, cfgTimer = null, buttons = [], squish = null;
  const OFFLINE = "store offline, couldn't reach the server";

  const local = key => ({
    get() { try { return localStorage.getItem(key); } catch { return null; } },
    set(v) { try { v ? localStorage.setItem(key, v) : localStorage.removeItem(key); } catch {} },
  });
  const store = local(STORE), paidStore = local(PAID);

  const api = async (path, opts = {}) => {
    const r = await fetch(path, { ...opts, headers: { 'content-type': 'application/json', ...(opts.headers || {}) } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `request failed (${r.status})`);
    return j;
  };

  const trim = s => String(s ?? '').replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
  const money = n => `${cfg?.symbol ?? ''}${Number.isInteger(n) ? n : Number(n || 0).toFixed(2)}`;
  const showErr = msg => { err.textContent = msg || ''; err.classList.toggle('on', !!msg); };

  const shake = el => {
    if (calm || !el) return;
    el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(2px)' }, { transform: 'translateX(0)' }],
      { duration: 420, easing: 'ease-out' });
  };
  const view = name => {
    if (shop.dataset.view === name) return;
    shop.dataset.view = name;
  };

  const copy = async text => {
    try { await navigator.clipboard.writeText(text); return true; }
    catch {
      const ta = Object.assign(document.createElement('textarea'), { value: text });
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch {}
      ta.remove();
      return ok;
    }
  };
  const flash = (el, ok, restore) => {
    el.classList.add('done');
    el.textContent = ok ? 'copied' : 'copy failed';
    setTimeout(() => { el.classList.remove('done'); el.textContent = restore(); }, 1200);
  };

  const renderChoose = changed => {
    if (!cfg || !plan) return;
    const i = cfg.plans.indexOf(plan);
    seg.style.setProperty('--i', i);
    const thumb = seg.querySelector('.seg-thumb');
    if (changed && !calm && thumb.animate) {
      squish?.cancel();
      squish = thumb.animate([{ scale: '1 1' }, { scale: '1.16 .9', offset: .35 }, { scale: '.98 1.02', offset: .7 }, { scale: '1 1' }], { duration: 560, easing: 'cubic-bezier(.33, 0, .2, 1)' });
    }
    buttons.forEach((b, j) => b.setAttribute('aria-checked', String(j === i)));
    roll($('price-num'), money(plan.price), changed, 0);
    roll($('price-per'), ` / ${plan.short}`, changed, 2);
    roll($('shop-approx'), cfg.rate ? `≈ ${(plan.price / cfg.rate).toFixed(5)} ltc` : '', changed, 1);
  };

  const roll = (el, text, animate, lag) => {
    const prev = el.dataset.t ?? '';
    el.dataset.t = text;
    if (!animate || calm || !el.animate) { el.textContent = text; return; }
    el.textContent = '';
    [...text].forEach((ch, i) => {
      if (ch === prev[i] || !/[0-9a-z]/i.test(ch)) { el.append(ch); return; }
      const reel = document.createElement('span');
      reel.className = 'reel';
      const face = Object.assign(document.createElement('span'), { className: 'reel-face', textContent: ch });
      const strip = document.createElement('span');
      strip.className = 'reel-strip';
      strip.append(...[prev[i] || ' ', ch].map(c => Object.assign(document.createElement('span'), { textContent: c })));
      reel.append(face, strip);
      el.append(reel);
      strip.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-50%)' }],
        { duration: 420, delay: i * 30 + lag * 40, easing: 'cubic-bezier(.3, .8, .25, 1)', fill: 'both' })
        .finished.then(() => { if (reel.isConnected) reel.replaceWith(ch); }).catch(() => {});
    });
  };

  const fmtLeft = ms => {
    const s = Math.max(0, Math.floor(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  const tick = () => {
    if (!order) return;
    const left = order.expiresAt - Date.now();
    $('shop-timer').textContent = order.status === 'pending' ? fmtLeft(left) : '';
    $('shop-timer').classList.toggle('low', left < 5 * 60_000);
  };

  const renderOrder = () => {
    if (!order) return view('choose');
    if (order.status === 'paid' && order.key) {
      stopPolling();
      $('shop-key').textContent = order.key;
      $('shop-key-exp').textContent = order.keyDays ? `${order.keyDays} days, starts when redeemed` : '';
      paidStore.set(order.id);
      if (store.get() === order.id) store.set(null);
      shop.dataset.state = 'paid';
      return view('key');
    }
    const card = order.method === 'card';
    shop.dataset.method = card ? 'card' : 'ltc';
    const go = $('shop-card-go');
    go.href = card && order.checkoutUrl ? order.checkoutUrl : '#';
    go.hidden = !(card && order.checkoutUrl);
    $('shop-amt').textContent = card ? '' : `${trim(order.status === 'partial' ? order.remaining : order.amount)} ltc`;
    $('shop-usd').textContent = order.due?.usd ? `$${order.due.usd}` : '';
    $('shop-eur').textContent = order.due?.eur ? `€${order.due.eur}` : '';
    $('shop-addr').textContent = order.address || '';
    const status = $('shop-status');
    const text = {
      pending: card ? 'waiting for card payment' : 'waiting for payment',
      partial: `received ${trim(order.received)} ltc, send the rest`,
      confirming: `payment seen, confirming ${Math.min(order.confirmations, order.required)}/${order.required}`,
      paid: 'payment confirmed, getting your key',
      expired: 'order expired, start a new one',
    }[order.status] || order.status;
    $('shop-status-text').textContent = text;
    status.dataset.state = order.status;
    shop.dataset.state = order.status;
    $('shop-back').textContent = order.status === 'expired' ? 'new order' : 'back';
    tick();
    view('pay');
  };

  const stopPolling = () => { clearTimeout(pollTimer); pollTimer = null; };
  const pollOrder = async () => {
    stopPolling();
    if (!order) return;
    try {
      order = await api(`api/order/${order.id}`);
      showErr('');
      renderOrder();
    } catch (e) {
      if (/not found/.test(e.message)) { if (paidStore.get() === order.id) paidStore.set(null); order = null; store.set(null); return renderOrder(); }
      showErr('connection issue, retrying…');
    }
    if (order && order.status !== 'paid' && order.status !== 'expired') pollTimer = setTimeout(pollOrder, document.hidden ? 15000 : 5000);
  };

  const ltcLabel = () => (cfg?.card ? 'pay with ltc' : 'buy');

  const buy = async method => {
    const card = method === 'card';
    const btn = $(card ? 'shop-card' : 'shop-buy');
    if (!cfg || !plan) { showErr(OFFLINE); return; }
    const label = btn.textContent;
    let leaving = false;
    btn.disabled = true;
    btn.classList.add('busy');
    btn.textContent = card ? 'opening checkout…' : 'creating order…';
    showErr('');
    try {
      order = await api('api/order', { method: 'POST', body: JSON.stringify({ plan: plan.id, method: card ? 'card' : 'ltc' }) });
      store.set(order.id);
      if (card && order.checkoutUrl) {
        leaving = true;
        location.href = order.checkoutUrl;
        return;
      }
      renderOrder();
      pollTimer = setTimeout(pollOrder, 5000);
    } catch (e) {
      showErr(e.message);
      shake(shop);
    } finally {
      if (!leaving) {
        btn.disabled = false;
        btn.classList.remove('busy');
        btn.textContent = label;
      }
    }
  };

  const reset = () => {
    stopPolling();
    order = null;
    store.set(null);
    shop.dataset.state = '';
    delete shop.dataset.method;
    showErr('');
    view('choose');
  };


  const init = async () => {
    clearTimeout(cfgTimer);
    cfgTimer = null;
    try {
      const c = await api('api/config');
      if (!c || !Array.isArray(c.plans) || !c.plans.length) throw new Error(OFFLINE);
      cfg = c;
    } catch {
      showErr(OFFLINE);
      $('shop-buy').disabled = true;
      cfgTimer = setTimeout(init, 10000);
      return;
    }
    showErr('');
    $('shop-buy').disabled = false;
    $('shop-card').hidden = !cfg.card;
    $('buy-row').classList.toggle('two', !!cfg.card);
    $('shop-buy').textContent = ltcLabel();
    $('shop-title').textContent = cfg.name;
    plan = cfg.plans[0];
    seg.style.setProperty('--n', cfg.plans.length);
    if (!buttons.length) buttons = cfg.plans.map(p => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.textContent = p.label;
      b.addEventListener('click', () => { if (plan !== p) { plan = p; renderChoose(true); } });
      seg.append(b);
      return b;
    });
    renderChoose(false);

    const back = new URLSearchParams(location.search).get('o');
    if (back && /^[\w-]{8,32}$/.test(back)) store.set(back);
    if (location.search) history.replaceState(null, '', location.pathname);
    const saved = store.get() || paidStore.get();
    if (saved) {
      order = { id: saved };
      await pollOrder();
      if (order && order.status === 'expired') reset();
    }
  };

  $('shop-buy').addEventListener('click', () => buy('ltc'));
  $('shop-card').addEventListener('click', () => buy('card'));
  $('shop-back').addEventListener('click', reset);
  $('shop-done').addEventListener('click', reset);
  $('copy-amt').addEventListener('click', async e => {
    if (order) flash(e.currentTarget, await copy(trim(order.status === 'partial' ? order.remaining : order.amount)), () => 'copy');
  });
  $('copy-addr').addEventListener('click', async e => {
    if (order) flash(e.currentTarget, await copy(order.address), () => 'copy');
  });
  $('shop-key').addEventListener('click', async e => {
    if (order?.key) flash(e.currentTarget, await copy(order.key), () => order?.key ?? '');
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && order && pollTimer) pollOrder(); });

  tickTimer = setInterval(tick, 1000);
  init();
})();
