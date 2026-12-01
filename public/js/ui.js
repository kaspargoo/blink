// Small DOM helpers for the settings panel.

let idCounter = 0;
const nextId = (prefix) => `${prefix}-${++idCounter}`;

function row(labelText, control, extra) {
  const div = document.createElement('div');
  div.className = 'control-row';
  const label = document.createElement('label');
  label.textContent = labelText;
  label.htmlFor = control.id;
  div.append(label, control);
  if (extra) div.append(extra);
  return div;
}

export function heading(text) {
  const h = document.createElement('div');
  h.className = 'section-title';
  h.textContent = text;
  return h;
}

export function selectRow(labelText, options, value, onChange) {
  const select = document.createElement('select');
  select.id = nextId('select');
  for (const [optValue, optLabel] of options) {
    const opt = document.createElement('option');
    opt.value = optValue;
    opt.textContent = optLabel;
    select.append(opt);
  }
  select.value = value;
  select.addEventListener('change', () => onChange(select.value));
  return row(labelText, select);
}

export function rangeRow(labelText, { min, max, step = 1, value, format }, onChange) {
  const input = document.createElement('input');
  input.type = 'range';
  input.id = nextId('range');
  Object.assign(input, { min, max, step, value });
  const output = document.createElement('span');
  output.className = 'range-value';
  output.textContent = format(Number(value));
  input.addEventListener('input', () => {
    output.textContent = format(Number(input.value));
    onChange(Number(input.value));
  });
  return row(labelText, input, output);
}

export function checkboxRow(labelText, checked, onChange) {
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.id = nextId('check');
  input.checked = checked;
  input.addEventListener('change', () => onChange(input.checked, input));
  const div = row(labelText, input);
  div.classList.add('checkbox-row');
  return div;
}

export function button(text, onClick, className = 'panel-button') {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = className;
  b.textContent = text;
  b.addEventListener('click', onClick);
  return b;
}

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;
