// Spot N harfine yerleşir ve seçim bekler. Efekt seçilirse parçacıklar ışıkta birleşir.
(() => {
  const root = document.documentElement;
  const splash = document.querySelector('.splash');
  if (!splash || splash.hasAttribute('data-skipping')) return;
  if (!root.classList.contains('intro')) {
    splash.remove();
    return;
  }

  const animation = new AbortController();
  const { signal } = animation;
  const watchdog = setTimeout(fail, 6000);
  let frame = 0;
  let imageUrl;

  function fail() {
    splash.dispatchEvent(new Event('norindell:intro-failed'));
  }

  splash.addEventListener('norindell:intro-stop', () => {
    animation.abort();
    clearTimeout(watchdog);
    cancelAnimationFrame(frame);
    if (imageUrl) URL.revokeObjectURL(imageUrl);
  }, { signal, once: true });

  const exposure = splash.querySelector('.intro-exposure');
  const backdrop = splash.querySelector('.intro-backdrop');
  const canvas = splash.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const brand = document.querySelector('.brand img');
  if (!ctx || !brand?.src) {
    fail();
    return;
  }

  // Yatay marka dosyasındaki renkli işareti, kendi gradyanlarıyla al.
  fetch(brand.src, { signal })
    .then(response => {
      if (!response.ok) throw new Error('Norindell logosu yüklenemedi');
      return response.text();
    })
    .then(async source => {
      if (signal.aborted) return;
      const document = new DOMParser().parseFromString(source, 'image/svg+xml');
      const mark = [...document.documentElement.children].find(node => node.localName === 'svg');
      if (!mark) throw new Error('Norindell işareti bulunamadı');
      mark.removeAttribute('x');
      mark.removeAttribute('y');
      mark.setAttribute('width', '932');
      mark.setAttribute('height', '1151');
      const asset = new XMLSerializer().serializeToString(mark);
      imageUrl = URL.createObjectURL(new Blob([asset], { type: 'image/svg+xml' }));
      const image = new Image();
      image.src = imageUrl;
      await image.decode();
      if (!signal.aborted) play(image);
    })
    .catch(error => {
      if (signal.aborted) return;
      console.error('Norindell intro', error);
      fail();
    });

  const artwork = { width: 93.13, height: 115.08 };
  const clamp = value => Math.max(0, Math.min(1, value));
  const progress = (time, start, end) => clamp((time - start) / (end - start));
  const smooth = t => t * t * (3 - 2 * t);

  // Marka rehberindeki gradyan, gök mavisinden gül pembesine yukarıdan aşağı iner.
  const palette = ['#7ac8f5', '#97bffe', '#b4b6fd', '#cfadf0', '#e3a6dc', '#f2a3c1'];
  const colors = palette.map(hex => hex.match(/[\da-f]{2}/g).map(channel => parseInt(channel, 16)));
  const core = { x: artwork.width * .52, y: artwork.height * .52 };
  const field = (x, y) => {
    const value = Math.sin(x * 19.17 + y * 51.13) * 43758.5453;
    return value - Math.floor(value);
  };
  function noise(x, y) {
    const col = Math.floor(x);
    const row = Math.floor(y);
    const u = smooth(x - col);
    const v = smooth(y - row);
    const upper = field(col, row) * (1 - u) + field(col + 1, row) * u;
    const lower = field(col, row + 1) * (1 - u) + field(col + 1, row + 1) * u;
    return upper * (1 - v) + lower * v;
  }
  const drift = (x, y) => .49 * y / artwork.height + .22 * (1 - x / artwork.width)
    + .23 * noise(x / 8.2, y / 8.2) + .06 * noise(x / 1.9, y / 1.9);

  function play(image) {
    const litAt = 2110;
    const waitAt = 2550;
    const dissolveAt = 2680;
    const coreAt = 4650;
    const jumpAt = 4730;
    const throughAt = 5250;
    const coastUntil = jumpAt + 1470;
    const revealAt = jumpAt + 850;
    const brightenAt = revealAt + 260;
    const endAt = jumpAt + 2000;
    const coastEasing = 4.2;
    const entrySpeed = 15 * 3.15 / (throughAt - jumpAt);
    const coastZoom = entrySpeed * (coastUntil - throughAt) / coastEasing;
    const streaks = Array.from({ length: 168 }, (_, i) => {
      const angle = i * Math.PI * (3 - Math.sqrt(5)) + field(i, 19) * .38;
      const depth = field(i, 23);
      return {
        dx: Math.cos(angle), dy: Math.sin(angle),
        distance: .018 + .35 * depth ** 2,
        speed: .75 + field(i, 31) * .65,
        width: .48 + field(i, 43) ** 2 * 1.25,
        delay: i < 70 ? field(i, 53) * 145 : 205 + (i - 70 + field(i, 53)) * 13.3,
        color: colors[Math.floor(field(i, 71) * colors.length)].join(','),
        intensity: .24 + field(i, 61) * .55,
      };
    });
    const layer = document.createElement('canvas');
    layer.width = 280;
    layer.height = 346;
    const paint = layer.getContext('2d');
    paint.drawImage(image, 0, 0, layer.width, layer.height);
    const silhouette = paint.getImageData(0, 0, layer.width, layer.height).data;

    const mask = document.createElement('canvas');
    mask.width = 103;
    mask.height = 127;
    const maskContext = mask.getContext('2d');
    const maskPixels = maskContext.createImageData(mask.width, mask.height);
    const releaseTime = new Float32Array(mask.width * mask.height);
    for (let row = 0; row < mask.height; row++) {
      for (let col = 0; col < mask.width; col++) {
        releaseTime[row * mask.width + col] = dissolveAt + 1020 * drift(col * artwork.width / mask.width, row * artwork.height / mask.height);
      }
    }

    const embers = [];
    const streams = [];
    const step = 1.17;
    for (let row = 1; row * step < artwork.height; row++) {
      for (let col = 1; col * step < artwork.width; col++) {
        const seed = field(col, row);
        const px = (col + (seed - .5) * .86) * step;
        const py = (row + (field(row, col + 3) - .5) * .86) * step;
        const sx = Math.floor(px * layer.width / artwork.width);
        const sy = Math.floor(py * layer.height / artwork.height);
        if (silhouette[(sy * layer.width + sx) * 4 + 3] < 138) continue;
        const level = py / artwork.height * (palette.length - 1);
        const lower = Math.floor(level);
        const color = colors[lower].map((value, i) => Math.round(value + (colors[Math.min(lower + 1, 5)][i] - value) * (level - lower)));
        const scatter = field(row + 13, col);
        const ember = {
          x: px, y: py, delay: dissolveAt + 1020 * drift(px, py),
          duration: 1230 + 470 * seed, seed, color: `rgb(${color.join(',')})`, flow: scatter - .5,
          size: .19 + .55 * scatter ** 2.1,
        };
        embers.push(ember);
        if (seed > .990) streams.push(ember);
      }
    }
    let width, height, scale, x, y, floorY, screenX, projection, windRoom;

    function resize() {
      width = splash.clientWidth;
      height = splash.clientHeight;
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(pixelRatio * width);
      canvas.height = Math.round(pixelRatio * height);
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      scale = Math.min(width * .50 / artwork.width, height * .36 / artwork.height, 2.94);
      x = (width - artwork.width * scale) / 2;
      y = height * .446 - artwork.height * scale / 2;
      floorY = y + artwork.height * scale + Math.max(32, artwork.height * scale * .23);
      screenX = width / 2;
      projection = Math.min(width * .66, height * .68, 720);
      windRoom = Math.min(1, width / (scale * 225));
    }

    function softLight(cx, cy, rx, ry, color, alpha) {
      if (alpha <= 0) return;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(rx, ry);
      const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      light.addColorStop(0, `rgba(${color},${alpha})`);
      light.addColorStop(.33, `rgba(${color},${alpha * .58})`);
      light.addColorStop(.68, `rgba(${color},${alpha * .15})`);
      light.addColorStop(1, `rgba(${color},0)`);
      ctx.fillStyle = light;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }

    function drawSpot(time) {
      const turn = smooth(progress(time, 80, litAt));
      const power = smooth(progress(time, 0, 600)) * (.55 + .45 * turn)
        * (1 - smooth(progress(time, jumpAt - 155, throughAt + 35)));
      const sourceX = screenX - projection * .32;
      const sourceY = -height * .11;
      const targetX = screenX - projection * .61 * (1 - turn);
      const pool = Math.min(width * .48, 236 + projection * .10);

      const glow = ctx.createLinearGradient(sourceX, sourceY, targetX, floorY);
      glow.addColorStop(0, 'rgba(151,191,254,.01)');
      glow.addColorStop(.30, 'rgba(151,191,254,.078)');
      glow.addColorStop(.65, 'rgba(180,182,253,.104)');
      glow.addColorStop(1, 'rgba(180,182,253,.015)');
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = glow;
      // İç içe yarı saydam hüzmeler, spotun havadaki kenarını yumuşatır.
      for (let feather = 0; feather < 15; feather++) {
        const spread = .34 + feather * .047;
        ctx.globalAlpha = power * (.086 - feather * .0037);
        ctx.beginPath();
        ctx.moveTo(sourceX - 12 * spread, sourceY);
        ctx.lineTo(sourceX + 12 * spread, sourceY);
        ctx.lineTo(targetX + pool * spread, floorY);
        ctx.quadraticCurveTo(targetX, floorY + 26 * spread, targetX - pool * spread, floorY);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      softLight(sourceX + (targetX - sourceX) * .55, y + artwork.height * scale * .14,
        pool * .74, Math.min(pool * 1.25, floorY * .3), '151,191,254', power * .047);
      softLight(targetX, floorY + 8, pool * 1.35, pool * .27, '118,116,203', power * .14);
      softLight(targetX, floorY, pool, pool * .16, '151,191,254', power * (.20 + .12 * turn));
      softLight(targetX, floorY - 1, pool * .70, pool * .092, '244,245,250', power * .17);
      softLight(targetX + pool * .27, floorY + 5, pool * .60, pool * .12, '227,166,220', power * .069);
      ctx.restore();
      const lineY = y + artwork.height * scale * .66;
      const onLogo = sourceX + (targetX - sourceX) * (lineY - sourceY) / (floorY - sourceY);
      return { turn, onLogo, power };
    }

    function drawMark(time, spot) {
      if (time >= dissolveAt + 1250) return;
      paint.globalCompositeOperation = 'source-over';
      paint.clearRect(0, 0, layer.width, layer.height);
      paint.drawImage(image, 0, 0, layer.width, layer.height);
      const center = (spot.onLogo - x) / scale * layer.width / artwork.width;
      const focus = center + (layer.width / 2 - center) * spot.turn;
      const focusY = layer.height * .66;
      const light = paint.createRadialGradient(focus, focusY, 0, focus, focusY, layer.height * (.57 + .34 * spot.turn));
      light.addColorStop(0, `rgba(255,255,255,${.15 + .85 * spot.power})`);
      light.addColorStop(.64, `rgba(255,255,255,${.09 + .91 * spot.power * spot.turn})`);
      light.addColorStop(1, 'rgba(255,255,255,.035)');
      paint.globalCompositeOperation = 'destination-in';
      paint.fillStyle = light;
      paint.fillRect(0, 0, layer.width, layer.height);
      if (time >= dissolveAt) {
        for (let index = 0; index < releaseTime.length; index++) {
          maskPixels.data[index * 4 + 3] = 255 * (1 - smooth(progress(time, releaseTime[index], releaseTime[index] + 228)));
        }
        maskContext.putImageData(maskPixels, 0, 0);
        paint.drawImage(mask, 0, 0, layer.width, layer.height);
      }
      ctx.drawImage(layer, x, y, artwork.width * scale, artwork.height * scale);
    }

    function pathAt(ember, t) {
      // Önce yumuşak bir sarmal, sonra ivmelenerek ışığın merkezine.
      const curl = Math.sin(Math.PI * t) ** 1.37;
      const home = t ** 2.32;
      const phase = ember.y * .079 + ember.x * .051 + t * 8.2;
      const turbulence = Math.sin(phase * 2.4 + ember.seed * 5);
      const horizontal = ((12 + ember.y * .35) * Math.sin(phase) + 27 + ember.flow * 29 + turbulence * 4) * windRoom;
      const vertical = 23 + 30 * Math.cos(phase - 1.18) + ember.flow * 28 + turbulence * 4;
      return {
        x: x + scale * (ember.x + (core.x - ember.x) * home + curl * horizontal),
        y: y + scale * (ember.y + (core.y - ember.y) * home - curl * vertical),
      };
    }

    function drawEnergy(time) {
      if (time < dissolveAt) return;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (const ember of streams) {
        const t = progress(time, ember.delay, ember.delay + ember.duration);
        if (t <= 0 || t >= 1) continue;
        const point = pathAt(ember, t);
        const strength = Math.sin(Math.PI * t) ** 2;
        softLight(point.x, point.y, 17 * scale, 10 * scale, '180,182,253', strength * .058);
        softLight(point.x, point.y, 6.5 * scale, 4 * scale, '151,191,254', strength * .089);
      }
      ctx.lineCap = 'round';
      for (const ember of embers) {
        const t = progress(time, ember.delay, ember.delay + ember.duration);
        if (t <= 0 || t >= 1) continue;
        const point = pathAt(ember, t);
        const envelope = smooth(progress(t, 0, .12)) * (1 - smooth(progress(t, .80, 1)));
        const twinkle = .68 + .32 * Math.sin(t * 24 + ember.seed * 35);
        ctx.globalAlpha = envelope * (.34 + twinkle * .56);
        const radius = Math.max(.48, ember.size * scale * (1 - .36 * t));
        if (ember.seed > .946) {
          const tail = pathAt(ember, Math.max(0, t - .011 - ember.flow * .014));
          ctx.beginPath();
          ctx.moveTo(tail.x, tail.y);
          ctx.lineTo(point.x, point.y);
          ctx.lineWidth = radius * .93;
          ctx.strokeStyle = ember.color;
          ctx.stroke();
        }
        ctx.fillStyle = ember.color;
        ctx.fillRect(point.x - radius / 2, point.y - radius / 2, radius, radius);
      }
      ctx.globalAlpha = 1;
      const focusX = x + core.x * scale;
      const focusY = y + core.y * scale;
      const gathering = smooth(progress(time, 3850, coreAt));
      const release = smooth(progress(time, throughAt - 142, throughAt + 390));
      const strength = gathering * (1 - release);
      if (strength > 0) {
        const size = scale * (1.6 + 2.05 * gathering - 1.7 * release);
        softLight(focusX, focusY, scale * (32 + 18 * release), scale * (30 + 10 * release), '151,191,254', .25 * strength);
        softLight(focusX, focusY, scale * 13, scale * 12, '207,173,240', .65 * strength);
        softLight(focusX, focusY, size * 1.9, size * 1.9, '244,245,250', .96 * strength);
        softLight(focusX, focusY, size * .92, size * .92, '255,255,255', strength);
        softLight(focusX, floorY - 1, Math.max(44, 32 * scale), 10 * scale, '180,182,253', .16 * strength);
      }
      ctx.restore();
    }

    function drawPassage(time, centerX, centerY) {
      const envelope = smooth(progress(time, jumpAt + 70, jumpAt + 286))
        * (1 - smooth(progress(time, coastUntil - 220, endAt - 250)));
      const extent = Math.hypot(width, height) * .57;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.lineCap = 'round';
      if (envelope > 0) {
        for (const ray of streaks) {
          const since = jumpAt + ray.delay;
          const travel = progress(time, since, since + 595);
          if (travel <= 0 || travel >= 1) continue;
          // Uzağa giden iz uzar. Kuyruk, aynı parçacığın bir önceki konumudur.
          const base = extent * ray.distance;
          const head = base * (1 + 18 * ray.speed * travel ** 3);
          const previous = Math.max(0, travel - .075 - ray.width * .032);
          const tail = base * (1 + 18 * ray.speed * previous ** 3);
          if (head - tail < .65 || tail > extent * 1.12) continue;
          const fromX = centerX + ray.dx * tail;
          const fromY = centerY + ray.dy * tail;
          const toX = centerX + ray.dx * head;
          const toY = centerY + ray.dy * head;
          const alpha = envelope * ray.intensity * smooth(progress(travel, .06, .5))
            * (1 - smooth(progress(travel, .83, 1)));
          const light = ctx.createLinearGradient(fromX, fromY, toX, toY);
          light.addColorStop(0, `rgba(${ray.color},0)`);
          light.addColorStop(.74, `rgba(${ray.color},${alpha * .67})`);
          light.addColorStop(1, `rgba(244,245,250,${alpha})`);
          ctx.strokeStyle = light;
          ctx.lineWidth = ray.width * (.70 + .67 * travel);
          ctx.beginPath();
          ctx.moveTo(fromX, fromY);
          ctx.lineTo(toX, toY);
          ctx.stroke();
        }
      }
      const bloom = smooth(progress(time, throughAt - 146, throughAt - 26))
        * (1 - progress(time, throughAt - 22, revealAt + 190)) ** 2;
      softLight(centerX, centerY, extent * .74, extent * .51, '180,182,253', bloom * .30);
      softLight(centerX, centerY, extent * .27, extent * .19, '244,245,250', bloom * .28);
      ctx.restore();
    }

    clearTimeout(watchdog);
    let startedAt;
    let continuedAt;
    function schedule() {
      if (!frame && !signal.aborted) frame = requestAnimationFrame(render);
    }

    function complete() {
      splash.dispatchEvent(new Event('norindell:intro-complete'));
    }

    function render(now) {
      try {
        draw(now);
      } catch (error) {
        console.error('Norindell intro', error);
        fail();
      }
    }

    function draw(now) {
      frame = 0;
      startedAt ??= now;
      const arrival = Math.min(now - startedAt, waitAt);
      if (arrival === waitAt) {
        if (!splash.hasAttribute('data-lit')) splash.setAttribute('data-lit', '');
        if (splash.hasAttribute('data-continue') && continuedAt === undefined) {
          continuedAt = now;
          // Kare döngüsü durursa da açılış süresi dolunca kapanır.
          const last = setTimeout(complete, endAt - waitAt + 400);
          signal.addEventListener('abort', () => clearTimeout(last));
        }
      }
      const time = continuedAt === undefined ? arrival : waitAt + now - continuedAt;
      if (time >= endAt) {
        complete();
        return;
      }
      ctx.clearRect(0, 0, width, height);
      const travel = progress(time, jumpAt, throughAt);
      // Hız, geçiş noktasında korunur ve ilerledikçe yumuşakça azalır.
      const coast = progress(time, throughAt, coastUntil);
      const zoom = 1 + 15 * travel ** 3.15 + coastZoom * (1 - (1 - coast) ** coastEasing);
      const centerX = x + core.x * scale;
      const centerY = y + core.y * scale;
      const aim = smooth(travel);
      const targetX = centerX + (width / 2 - centerX) * aim;
      const targetY = centerY + (height / 2 - centerY) * aim;
      ctx.save();
      ctx.translate(targetX, targetY);
      ctx.scale(zoom, zoom);
      ctx.translate(-centerX, -centerY);
      const spot = drawSpot(time);
      drawMark(time, spot);
      drawEnergy(time);
      ctx.restore();
      if (time >= jumpAt) drawPassage(time, targetX, targetY);
      if (time >= revealAt) {
        // Işık alanı çekildikten sonra site bir süre düşük pozlamada görünür.
        const stageFade = smooth(progress(time, revealAt, revealAt + 390));
        const pageLight = smooth(progress(time, brightenAt, endAt - 55)) ** 1.24;
        backdrop.style.opacity = 1 - stageFade;
        exposure.style.opacity = .91 * (1 - pageLight);
      }
      if (time < waitAt || continuedAt !== undefined) schedule();
    }

    window.addEventListener('resize', () => { resize(); schedule(); }, { signal });
    splash.addEventListener('norindell:intro-continue', schedule, { signal });
    resize();
    schedule();
  }
})();
