// Compiled with audit.mjs and example.json by build.mjs. No untrusted HTML is inserted.
const el = (id) => document.getElementById(id);
const node = (tag, text = '', className = '') => {
  const item = document.createElement(tag);
  item.textContent = text;
  item.className = className;
  return item;
};
const names = { all: 'All checks', block: 'Blockers', review: 'Review', pass: 'Passed' };
const labels = { block: 'Blocker', review: 'Review', pass: 'Passed' };
const fields = {
  available: 'Shopify available',
  stock: 'Supplier stock',
  reserve: 'Safety reserve',
  target: 'Suggested availability',
  ageHours: 'Age in hours',
  maxAgeHours: 'Allowed hours',
  variants: 'Shopify variants',
  supplierRows: 'Supplier rows',
};
const fixtures = {
  '/shop/pendants/': '/collections/pendants',
  '/guides/height/': '/blogs/guides/height',
  '/shop/brass/': '/collections/brass',
};
let input, report, demo, selected, filter;
const idOf = (row) => row.area + ':' + row.key;

function notice(message, error = false) {
  el('notice').textContent = message;
  el('notice').className = error ? 'error' : '';
}

function start(next, isDemo) {
  const checked = audit(next); // Keep the last valid view intact after invalid uploads.
  input = next;
  report = checked;
  demo = isDemo;
  selected = null;
  filter = 'all';
  el('area').value = '';
  notice('');
  render();
}

function badge(status) {
  const tag = node('span', labels[status], 'tag ' + status);
  tag.prepend(node('i', '', 'dot ' + status));
  return tag;
}

function simulate(item) {
  const data = structuredClone(input);
  if (item.area === 'WordPress') data.redirects[item.key] = fixtures[item.key];
  else if (item.code === 'stale') {
    // A new, synthetic supplier reading from the fixture's reference time.
    const index = data.supplier.findIndex((r) => r.sku === item.key);
    data.supplier[index] = { sku: item.key, stock: 8, observed: data.asOf };
  } else data.shopify.find((r) => r.sku === item.key).available = item.evidence.target;
  report = audit(data);
  input = data;
  filter = 'all';
  render();
  notice('Simulated a correction for ' + item.key + '. All checks ran again. No live data changed.');
  el('detail').focus({ preventScroll: true });
}

function details(item) {
  const panel = el('detail');
  panel.replaceChildren();
  if (!item) {
    panel.append(node('h2', 'No matching checks'), node('p', 'Try a different result or platform.'));
    return;
  }
  const head = node('div', '', 'row');
  head.append(node('span', item.area + ' evidence', 'label'), badge(item.status));
  panel.append(head, node('div', item.key, 'key'), node('h3', item.title), node('p', item.detail));
  if (item.evidence.path) {
    const list = node('ol');
    for (const path of item.evidence.path) list.append(node('li', path));
    panel.append(list);
  } else if (Object.keys(item.evidence).length) {
    const data = node('dl');
    for (const [key, value] of Object.entries(item.evidence)) {
      const pair = node('div');
      pair.append(node('dt', fields[key]), node('dd', value ?? 'Unknown'));
      data.append(pair);
    }
    panel.append(data);
  }
  if (demo && item.status !== 'pass') {
    const action = node('button', 'Simulate correction', 'primary');
    action.onclick = () => simulate(item);
    panel.append(action, node('small', 'Updates this sample only. Reset the demo to undo all changes.'));
  } else
    panel.append(
      node('small', demo ? 'No action needed for this check.' : 'Imported snapshots are read-only.'),
    );
  if (matchMedia('(max-width:860px)').matches) {
    const back = node('button', 'Back to findings');
    back.onclick = () => el('list').querySelector('[aria-pressed=true]')?.focus();
    panel.append(back);
  }
}

function render() {
  const all = report.findings;
  const counts = { all: all.length, ...report.counts };
  el('stats').replaceChildren();
  for (const [key, total] of Object.entries(counts)) {
    const button = node('button', '', 'stat');
    const title = node('span', names[key]);
    title.prepend(node('i', '', 'dot ' + key));
    button.append(title, node('b', total));
    button.setAttribute('aria-pressed', key === filter);
    button.onclick = () => {
      filter = key;
      el('area').value = '';
      selected = null;
      render();
      el('stats').querySelector('[aria-pressed=true]').focus({ preventScroll: true });
    };
    el('stats').append(button);
  }
  const area = el('area').value;
  const visible = all.filter(
    (row) => (filter === 'all' || row.status === filter) && (!area || row.area === area),
  );
  const current = visible.find((row) => idOf(row) === selected) ?? visible[0];
  selected = current && idOf(current);
  el('heading').textContent = 'Findings (' + visible.length + ')';
  const list = el('list');
  list.replaceChildren();
  if (!visible.length) list.append(node('p', 'No matching findings.', 'empty'));
  const fragment = document.createDocumentFragment();
  for (const row of visible) {
    const button = node('button', '', 'record');
    const key = node('span');
    key.append(node('strong', row.key), node('small', row.area));
    button.append(key, node('span', row.title), badge(row.status));
    button.setAttribute('aria-pressed', row === current);
    button.onclick = () => {
      list.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed', false);
      button.setAttribute('aria-pressed', true);
      selected = idOf(row);
      details(row);
      if (matchMedia('(max-width:860px)').matches) el('detail').focus();
    };
    fragment.append(button);
  }
  list.append(fragment);
  details(current);
  el('source').textContent = (demo ? 'Sample data' : 'Local snapshot') + ' · ' + input.asOf;
}

el('reset').onclick = () => start(structuredClone(sample), true);
el('area').onchange = render;
el('load').onclick = () => el('file').click();
el('file').onchange = async (event) => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    if (file.size > 2_000_000) throw new Error('Choose a snapshot smaller than 2 MB.');
    start(JSON.parse(await file.text()), false);
  } catch (error) {
    notice(error instanceof SyntaxError ? 'Invalid JSON file.' : error.message, true);
  }
};
el('export').onclick = () => {
  const link = node('a');
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }),
  );
  link.download = 'preflight-report.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
start(structuredClone(sample), true);
