const moves = new Map([
  ['ArrowLeft', [-1, 0]],
  ['ArrowRight', [1, 0]],
  ['ArrowUp', [0, -1]],
  ['ArrowDown', [0, 1]],
]);

function setupColorPicker(picker, suffix = '') {
  const element = id => picker.querySelector(`#${id}${suffix}`);
  const photoInput = element('photo');
  const status = element('photo-status');
  const preview = element('preview');
  const canvas = element('photo-canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const marker = element('marker');
  const swatch = element('swatch');
  const hexValue = element('hex-value');
  const rgbValue = element('rgb-value');

  let loadId = 0;
  let selectedPoint = null;

  function showColor(x, y) {
    x = Math.min(canvas.width - 1, Math.max(0, x));
    y = Math.min(canvas.height - 1, Math.max(0, y));
    const [red, green, blue, alpha] = context.getImageData(x, y, 1, 1).data;
    const hex = '#' + [red, green, blue]
      .map(channel => channel.toString(16).padStart(2, '0'))
      .join('').toUpperCase();

    selectedPoint = { x, y };
    marker.style.left = `${(x + 0.5) / canvas.width * 100}%`;
    marker.style.top = `${(y + 0.5) / canvas.height * 100}%`;
    marker.hidden = false;
    swatch.style.backgroundColor = alpha ? hex : '';
    hexValue.textContent = alpha ? hex : 'Saydam';
    rgbValue.textContent = alpha ? `${red}, ${green}, ${blue}` : '—';
    picker.dispatchEvent(new CustomEvent('colorpick', { detail: alpha ? [red, green, blue] : null }));
  }

  photoInput.addEventListener('change', async () => {
    const file = photoInput.files[0];
    if (!file) return;

    const currentLoad = ++loadId;
    selectedPoint = null;
    picker.dispatchEvent(new CustomEvent('photoready', { detail: false }));
    picker.dispatchEvent(new CustomEvent('colorpick', { detail: null }));
    marker.hidden = true;
    canvas.hidden = true;
    preview.dataset.empty = 'true';
    swatch.style.backgroundColor = '';
    hexValue.textContent = '—';
    rgbValue.textContent = '—';
    status.textContent = 'Fotoğraf açılıyor…';

    const image = new Image();
    const url = URL.createObjectURL(file);
    try {
      image.src = url;
      await image.decode();
      if (currentLoad !== loadId) return;

      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      context.drawImage(image, 0, 0);
      canvas.hidden = false;
      preview.dataset.empty = 'false';
      picker.dispatchEvent(new CustomEvent('photoready', { detail: true }));
      status.textContent = 'Rengini öğrenmek istediğin noktayı seç.';
    } catch {
      if (currentLoad === loadId) {
        status.textContent = 'Fotoğraf açılamadı. Başka bir JPG, PNG veya WebP dosyası seç.';
      }
    } finally {
      URL.revokeObjectURL(url);
    }
  });

  canvas.addEventListener('click', event => {
    const bounds = canvas.getBoundingClientRect();
    const x = Math.floor((event.clientX - bounds.left) / bounds.width * canvas.width);
    const y = Math.floor((event.clientY - bounds.top) / bounds.height * canvas.height);
    showColor(x, y);
  });

  canvas.addEventListener('keydown', event => {
    const move = moves.get(event.key);
    if (!move) return;

    event.preventDefault();
    if (!selectedPoint) {
      showColor(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2));
      return;
    }

    const [dx, dy] = move;
    const step = event.shiftKey ? 10 : 1;
    showColor(selectedPoint.x + dx * step, selectedPoint.y + dy * step);
  });
}

setupColorPicker(document.querySelector('#primary-picker'));
setupColorPicker(document.querySelector('#secondary-picker'), '-second');
