const roomInput = document.querySelector('#paint-photo');
const primaryRoomButton = document.querySelector('#use-primary-photo');
const paintSource = document.querySelector('#paint-source');
const paintContext = paintSource.getContext('2d');
const originalRoom = document.createElement('canvas');
const roomResult = document.querySelector('#paint-result');
const downloadPaint = document.querySelector('#download-paint');
const paintInput = document.querySelector('#paint-color');
const paintHex = document.querySelector('#paint-hex');
const paintStatus = document.querySelector('#paint-status');
const pointCount = document.querySelector('#point-count');
const undoPoint = document.querySelector('#undo-point');
const clearPoints = document.querySelector('#clear-points');
const applyPaint = document.querySelector('#apply-paint');
const autoSelect = document.querySelector('#select-wall');
const manualSelect = document.querySelector('#manual-wall');
const maskTools = document.querySelector('#mask-tools');
const addMask = document.querySelector('#add-mask');
const removeMask = document.querySelector('#remove-mask');
const brushSize = document.querySelector('#mask-brush');
const wallHelp = document.querySelector('#wall-help');
const harmonyResults = document.querySelector('#harmony-results');
const harmonyRequest = createRequest('#harmony-status');
let roomReady = false;
let roomLoad = 0;
let wallPoints = [];
let keyboardPoint = null;
let paintRequest;
let previewUrl;
let wallRequest;
let wallMask;
let maskOverlay;
let maskPixelCount = 0;
let brushMode;
let brushPointer;

function rgbFromHex(hex) {
  return [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16));
}

function clearPreview(message) {
  paintRequest?.abort();
  paintRequest = undefined;
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = undefined;
  roomResult.removeAttribute('src');
  roomResult.hidden = true;
  downloadPaint.hidden = true;
  downloadPaint.removeAttribute('href');
  document.querySelector('#paint-result-frame').classList.remove('has-image');
  paintStatus.textContent = message;
}

function drawSelection() {
  if (!roomReady) return;
  paintContext.clearRect(0, 0, paintSource.width, paintSource.height);
  paintContext.drawImage(originalRoom, 0, 0);
  if (wallMask) paintContext.drawImage(maskOverlay, 0, 0);
  const unit = Math.max(1, paintSource.width / 400);
  if (wallPoints.length) {
    paintContext.beginPath();
    wallPoints.forEach(([x, y], index) => index === 0 ? paintContext.moveTo(x, y) : paintContext.lineTo(x, y));
    if (wallPoints.length >= 3) {
      paintContext.closePath();
      paintContext.fillStyle = 'rgba(246, 200, 97, 0.28)';
      paintContext.fill();
    }
    paintContext.strokeStyle = '#ffffff';
    paintContext.lineWidth = unit * 2;
    paintContext.stroke();
    wallPoints.forEach(([x, y]) => {
      paintContext.beginPath();
      paintContext.arc(x, y, unit * 3.5, 0, Math.PI * 2);
      paintContext.fillStyle = '#f6c861';
      paintContext.fill();
      paintContext.strokeStyle = '#182925';
      paintContext.lineWidth = unit;
      paintContext.stroke();
    });
  }
  if (keyboardPoint) {
    const [x, y] = keyboardPoint;
    paintContext.strokeStyle = '#ffffff';
    paintContext.lineWidth = unit * 2;
    paintContext.strokeRect(x - unit * 4, y - unit * 4, unit * 8, unit * 8);
  }
}

function updateSelection() {
  const hasMask = Boolean(wallMask);
  const selecting = Boolean(wallRequest);
  pointCount.textContent = hasMask ? 'Otomatik seçim' : `${wallPoints.length} nokta`;
  undoPoint.disabled = hasMask || !wallPoints.length;
  clearPoints.disabled = !hasMask && !wallPoints.length && !selecting;
  autoSelect.disabled = !roomReady || selecting;
  manualSelect.disabled = !roomReady || (!hasMask && !selecting);
  applyPaint.disabled = !roomReady || selecting || (hasMask ? !maskPixelCount : wallPoints.length < 3);
  maskTools.hidden = !hasMask;
  wallHelp.textContent = hasMask ? 'Sarı alan algılanan duvarı gösterir. Gerekirse fırçayla düzelt.' : 'Tüm duvarı seçebilir veya en az 3 köşeyi sırayla işaretleyebilirsin.';
  const message = selecting ? 'Duvar algılanıyor…' : hasMask ? 'Duvar seçildi. Boyayı uygula veya fırçayla düzelt.' : roomReady ? 'Duvarı otomatik seç veya köşelerini işaretle.' : 'Başlamak için bir oda fotoğrafı seç.';
  clearPreview(message);
  drawSelection();
}

function setBrush(mode) {
  brushMode = mode;
  addMask.setAttribute('aria-pressed', String(mode === 'add'));
  removeMask.setAttribute('aria-pressed', String(mode === 'remove'));
  if (mode) paintSource.dataset.brush = mode;
  else delete paintSource.dataset.brush;
}

function clearWallMask() {
  wallRequest?.abort();
  wallRequest = undefined;
  wallMask = undefined;
  maskOverlay = undefined;
  maskPixelCount = 0;
  brushPointer = undefined;
  setBrush(undefined);
}

function updateMaskOverlay() {
  const width = wallMask.width;
  const height = wallMask.height;
  const pixels = wallMask.getContext('2d').getImageData(0, 0, width, height);
  maskPixelCount = 0;
  for (let index = 0; index < pixels.data.length; index += 4) {
    const selected = pixels.data[index] >= 128;
    if (selected) maskPixelCount++;
    pixels.data[index] = 246;
    pixels.data[index + 1] = 200;
    pixels.data[index + 2] = 97;
    pixels.data[index + 3] = selected ? 104 : 0;
  }
  maskOverlay.getContext('2d').putImageData(pixels, 0, 0);
}

function loadRoom(source) {
  clearWallMask();
  const width = source.naturalWidth || source.width;
  const height = source.naturalHeight || source.height;
  const scale = Math.min(1, 1000 / Math.max(width, height));
  paintSource.width = originalRoom.width = Math.max(1, Math.round(width * scale));
  paintSource.height = originalRoom.height = Math.max(1, Math.round(height * scale));
  originalRoom.getContext('2d').drawImage(source, 0, 0, originalRoom.width, originalRoom.height);
  wallPoints = [];
  keyboardPoint = null;
  roomReady = true;
  paintSource.hidden = false;
  document.querySelector('#paint-source-frame').classList.add('has-image');
  updateSelection();
}

roomInput.addEventListener('change', async () => {
  const file = roomInput.files[0];
  if (!file) return;
  const load = ++roomLoad;
  clearWallMask();
  roomReady = false;
  wallPoints = [];
  paintSource.hidden = true;
  document.querySelector('#paint-source-frame').classList.remove('has-image');
  updateSelection();
  paintStatus.textContent = 'Fotoğraf açılıyor…';
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (load === roomLoad) loadRoom(image);
  } catch {
    if (load === roomLoad) paintStatus.textContent = 'Fotoğraf açılamadı. Başka bir görsel seç.';
  } finally {
    URL.revokeObjectURL(url);
  }
});

primaryPicker.addEventListener('photoready', event => { primaryRoomButton.disabled = !event.detail; });
primaryRoomButton.addEventListener('click', () => {
  ++roomLoad;
  roomInput.value = '';
  loadRoom(primaryPicker.querySelector('#photo-canvas'));
});

function addPoint(x, y) {
  if (wallMask) return;
  if (wallRequest) clearWallMask();
  if (wallPoints.some(point => point[0] === x && point[1] === y)) return;
  if (wallPoints.length >= 100) {
    paintStatus.textContent = 'En fazla 100 nokta seçebilirsin.';
    return;
  }
  wallPoints.push([x, y]);
  updateSelection();
}

function pointFromEvent(event) {
  const bounds = paintSource.getBoundingClientRect();
  const x = Math.max(0, Math.min(paintSource.width - 1, Math.floor((event.clientX - bounds.left) / bounds.width * paintSource.width)));
  const y = Math.max(0, Math.min(paintSource.height - 1, Math.floor((event.clientY - bounds.top) / bounds.height * paintSource.height)));
  return [x, y];
}

paintSource.addEventListener('click', event => {
  if (wallMask) return;
  keyboardPoint = null;
  addPoint(...pointFromEvent(event));
});

function brushMask(first, second) {
  const context = wallMask.getContext('2d');
  const diameter = Number(brushSize.value);
  const color = brushMode === 'add' ? '#fff' : '#000';
  context.fillStyle = context.strokeStyle = color;
  context.lineWidth = diameter;
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(...first);
  context.lineTo(...second);
  context.stroke();
  context.beginPath();
  context.arc(...second, diameter / 2, 0, Math.PI * 2);
  context.fill();
  updateMaskOverlay();
  drawSelection();
}

addMask.addEventListener('click', () => setBrush('add'));
removeMask.addEventListener('click', () => setBrush('remove'));
paintSource.addEventListener('pointerdown', event => {
  if (!wallMask || !brushMode || event.button !== 0) return;
  const point = pointFromEvent(event);
  brushPointer = { id: event.pointerId, point };
  paintSource.setPointerCapture(event.pointerId);
  clearPreview('Duvar seçimi düzenleniyor…');
  brushMask(point, point);
});
paintSource.addEventListener('pointermove', event => {
  if (brushPointer?.id !== event.pointerId) return;
  const point = pointFromEvent(event);
  brushMask(brushPointer.point, point);
  brushPointer.point = point;
});
function finishBrush(event) {
  if (brushPointer?.id !== event.pointerId) return;
  brushPointer = undefined;
  updateSelection();
}
paintSource.addEventListener('pointerup', finishBrush);
paintSource.addEventListener('pointercancel', finishBrush);
paintSource.addEventListener('lostpointercapture', finishBrush);

paintSource.addEventListener('keydown', event => {
  const move = moves.get(event.key);
  if (!move && event.key !== 'Enter') return;
  event.preventDefault();
  keyboardPoint ||= [Math.floor(paintSource.width / 2), Math.floor(paintSource.height / 2)];
  if (event.key === 'Enter') {
    if (wallMask && brushMode) {
      brushMask(keyboardPoint, keyboardPoint);
      updateSelection();
    } else addPoint(...keyboardPoint);
  }
  else {
    const step = event.shiftKey ? 10 : 1;
    keyboardPoint = [
      Math.max(0, Math.min(paintSource.width - 1, keyboardPoint[0] + move[0] * step)),
      Math.max(0, Math.min(paintSource.height - 1, keyboardPoint[1] + move[1] * step)),
    ];
    drawSelection();
  }
});

undoPoint.addEventListener('click', () => { wallPoints.pop(); updateSelection(); });
function resetSelection() {
  clearWallMask();
  wallPoints = [];
  keyboardPoint = null;
  updateSelection();
}
clearPoints.addEventListener('click', resetSelection);
manualSelect.addEventListener('click', resetSelection);

autoSelect.addEventListener('click', async () => {
  if (location.protocol === 'file:') {
    paintStatus.textContent = 'Bu özellik için uygulamayı Flask üzerinden aç.';
    return;
  }
  const request = new AbortController();
  wallRequest = request;
  updateSelection();
  try {
    const photo = await new Promise(resolve => originalRoom.toBlob(resolve, 'image/png'));
    if (request.signal.aborted) return;
    if (!photo) throw new Error('Fotoğraf hazırlanamadı.');
    const form = new FormData();
    form.append('photo', photo, 'room.png');
    const response = await fetch('/api/wall-mask', { method: 'POST', body: form, signal: request.signal });
    if (!response.ok) {
      const result = await response.json();
      throw new Error(result.error || 'Duvar algılanamadı.');
    }
    const bitmap = await createImageBitmap(await response.blob());
    if (request.signal.aborted) { bitmap.close(); return; }
    wallMask = document.createElement('canvas');
    maskOverlay = document.createElement('canvas');
    wallMask.width = maskOverlay.width = bitmap.width;
    wallMask.height = maskOverlay.height = bitmap.height;
    wallMask.getContext('2d', { willReadFrequently: true }).drawImage(bitmap, 0, 0);
    bitmap.close();
    wallPoints = [];
    keyboardPoint = null;
    setBrush(undefined);
    updateMaskOverlay();
    wallRequest = undefined;
    updateSelection();
  } catch (error) {
    if (!request.signal.aborted) {
      wallRequest = undefined;
      updateSelection();
      paintStatus.textContent = error.message || 'Duvar algılanamadı. Elle seçim yapabilirsin.';
    }
  }
});

applyPaint.addEventListener('click', async () => {
  clearPreview('Duvar boyanıyor…');
  if (location.protocol === 'file:') {
    paintStatus.textContent = 'Bu özellik için uygulamayı Flask üzerinden aç.';
    return;
  }
  const request = new AbortController();
  paintRequest = request;
  applyPaint.disabled = true;
  const form = new FormData();
  form.append('points', JSON.stringify(wallPoints));
  form.append('rgb', JSON.stringify(rgbFromHex(paintInput.value)));
  try {
    const photo = await new Promise(resolve => originalRoom.toBlob(resolve, 'image/png'));
    if (request.signal.aborted) return;
    if (!photo) throw new Error('Fotoğraf hazırlanamadı.');
    form.append('photo', photo, 'room.png');
    if (wallMask) {
      const mask = await new Promise(resolve => wallMask.toBlob(resolve, 'image/png'));
      if (request.signal.aborted) return;
      if (!mask) throw new Error('Duvar seçimi hazırlanamadı.');
      form.append('mask', mask, 'wall-mask.png');
    }
    const response = await fetch('/api/paint', { method: 'POST', body: form, signal: request.signal });
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Boya uygulanamadı.');
    }
    const result = await response.blob();
    if (request.signal.aborted) return;
    previewUrl = URL.createObjectURL(result);
    roomResult.src = previewUrl;
    roomResult.hidden = false;
    downloadPaint.href = previewUrl;
    downloadPaint.hidden = false;
    document.querySelector('#paint-result-frame').classList.add('has-image');
    paintStatus.textContent = 'Boya seçili alana uygulandı.';
  } catch (error) {
    if (!request.signal.aborted) paintStatus.textContent = error.message || 'Boya uygulanamadı.';
  } finally {
    if (!request.signal.aborted) applyPaint.disabled = wallMask ? !maskPixelCount : wallPoints.length < 3;
  }
});

function changePaintColor(hex) {
  paintInput.value = hex;
  paintHex.textContent = hex.toUpperCase();
  document.querySelector('#harmony-base-chip').style.backgroundColor = hex;
  document.querySelector('#harmony-base-value').textContent = hex.toUpperCase();
  updateSelection();
  harmonyResults.replaceChildren();
  harmonyRequest.send('/api/harmony', rgbFromHex(hex), colors => {
    harmonyResults.replaceChildren(...colors.map(color => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'harmony-color';
      const swatch = document.createElement('span');
      swatch.style.backgroundColor = color.hex;
      const name = document.createElement('strong');
      name.textContent = color.name;
      const code = document.createElement('small');
      code.textContent = color.hex;
      button.append(swatch, name, code);
      button.addEventListener('click', () => changePaintColor(color.hex));
      return button;
    }));
  });
}

paintInput.addEventListener('input', () => changePaintColor(paintInput.value));
document.addEventListener('paintcolor', event => changePaintColor(event.detail));
changePaintColor(paintInput.value);

const amountRequest = createRequest('#amount-status');
const calculator = document.querySelector('#paint-calculator');
const estimate = document.querySelector('#paint-estimate');
calculator.addEventListener('input', () => { amountRequest.reset(); estimate.hidden = true; });
calculator.addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(calculator);
  estimate.hidden = true;
  amountRequest.send('/api/paint-amount', {
    area: Number(data.get('area')), coats: Number(data.get('coats')), coverage: Number(data.get('coverage')),
  }, result => {
    document.querySelector('#liters-value').textContent = `${formatNumber.format(result.liters)} L`;
    document.querySelector('#purchase-value').textContent = `Tam litreye yuvarlandığında ${formatNumber.format(result.whole_liters)} L`;
    estimate.hidden = false;
  });
});
