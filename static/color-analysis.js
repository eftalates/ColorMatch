const primaryPicker = document.querySelector('#primary-picker');
const secondaryPicker = document.querySelector('#secondary-picker');
const analyzeButton = document.querySelector('#analyze');
const analysisResults = document.querySelector('#analysis-results');
const palette = document.querySelector('#palette');
const histogramCanvas = document.querySelector('#histogram');
const ralResults = document.querySelector('#ral-results');
const formatNumber = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });

function createRequest(statusId) {
  const status = document.querySelector(statusId);
  let active;

  function reset(message = '') {
    active?.abort();
    active = undefined;
    status.textContent = message;
  }

  async function send(path, body, render, contentType = 'application/json') {
    reset('Hesaplanıyor…');
    if (location.protocol === 'file:') {
      status.textContent = 'Bu özellik için uygulamayı Flask üzerinden aç.';
      return;
    }

    const request = new AbortController();
    active = request;
    try {
      const response = await fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': contentType },
        body: contentType === 'application/json' ? JSON.stringify(body) : body,
        signal: request.signal,
      });
      const result = await response.json();
      if (request.signal.aborted) return;
      if (!response.ok) {
        status.textContent = result.error || 'İşlem tamamlanamadı.';
        return;
      }
      status.textContent = render(result) || '';
    } catch (error) {
      if (!request.signal.aborted) status.textContent = 'İşlem tamamlanamadı. Tekrar dene.';
    }
  }

  return { reset, send };
}

function colorItem(hex, title, detail) {
  const item = document.createElement('li');
  const chip = document.createElement('span');
  chip.className = 'color-chip';
  chip.style.backgroundColor = hex;
  chip.setAttribute('aria-hidden', 'true');
  const label = document.createElement('strong');
  label.textContent = title;
  const info = document.createElement('span');
  info.className = 'hint';
  info.textContent = detail;
  item.append(chip, label, info);
  return item;
}

function drawHistogram(histogram) {
  const ctx = histogramCanvas.getContext('2d');
  const { width, height } = histogramCanvas;
  const left = 56;
  const top = 17;
  const right = width - 24;
  const bottom = height - 32;
  const channels = [
    [histogram.red, '#ad2525'],
    [histogram.green, '#217244'],
    [histogram.blue, '#245eb9'],
  ];
  const peak = Math.max(...channels.flatMap(([values]) => values));

  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = '#89938c';
  ctx.beginPath();
  ctx.moveTo(left, top);
  ctx.lineTo(left, bottom);
  ctx.lineTo(right, bottom);
  ctx.stroke();
  ctx.font = '15px system-ui';
  ctx.fillStyle = '#233128';
  ctx.textAlign = 'right';
  ctx.fillText(formatNumber.format(peak), left - 6, top + 5);
  ctx.fillText('0', left - 6, bottom + 5);
  ctx.textAlign = 'center';
  for (const value of [0, 64, 128, 192, 255]) {
    ctx.fillText(value, left + value / 255 * (right - left), bottom + 23);
  }

  for (const [values, color] of channels) {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    values.forEach((count, value) => {
      const x = left + value / 255 * (right - left);
      const y = bottom - count / peak * (bottom - top);
      if (value === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }
  ctx.lineWidth = 1;
}

const analysis = createRequest('#analysis-status');
primaryPicker.addEventListener('photoready', event => {
  analysis.reset();
  analysisResults.hidden = true;
  analyzeButton.disabled = !event.detail;
});

analyzeButton.addEventListener('click', () => {
  const photo = primaryPicker.querySelector('#photo-canvas');
  const sample = document.createElement('canvas');
  const scale = Math.min(1, 320 / Math.max(photo.width, photo.height));
  sample.width = Math.max(1, Math.round(photo.width * scale));
  sample.height = Math.max(1, Math.round(photo.height * scale));
  const context = sample.getContext('2d');
  context.imageSmoothingEnabled = false;
  context.drawImage(photo, 0, 0, sample.width, sample.height);
  const pixels = context.getImageData(0, 0, sample.width, sample.height).data;

  analysisResults.hidden = true;
  analysis.send('/api/analyze', pixels, result => {
    palette.replaceChildren(...result.palette.map(color =>
      colorItem(color.hex, color.hex, `%${formatNumber.format(color.percent)}`)
    ));
    drawHistogram(result.histogram);
    analysisResults.hidden = false;
    return 'Fotoğraf analizi tamamlandı.';
  }, 'application/octet-stream');
});

const ral = createRequest('#ral-status');
const comparison = createRequest('#compare-status');
let firstColor;
let secondColor;

function updateComparison() {
  if (!firstColor || !secondColor) {
    comparison.reset('Karşılaştırmak için her iki fotoğraftan bir renk seç.');
    return;
  }
  comparison.send('/api/compare', [firstColor, secondColor], result =>
    `İki renk arasındaki fark (ΔE 76) ${formatNumber.format(result.delta_e)}. Değer küçüldükçe renkler birbirine yaklaşır.`
  );
}

primaryPicker.addEventListener('colorpick', event => {
  firstColor = event.detail;
  ralResults.replaceChildren();
  if (firstColor) {
    ral.send('/api/ral', firstColor, results => {
      ralResults.replaceChildren(...results.map(color => colorItem(
        color.hex, `${color.code} · ${color.name}`,
        `${color.hex} · ΔE ${formatNumber.format(color.delta_e)}`
      )));
    });
  } else {
    ral.reset('Sonuçları görmek için fotoğraftan bir renk seç.');
  }
  updateComparison();
});

secondaryPicker.addEventListener('colorpick', event => {
  secondColor = event.detail;
  updateComparison();
});
