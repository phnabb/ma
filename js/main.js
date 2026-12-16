(() => {
  'use strict';

  const stage = document.querySelector('.greeting__stage');
  const envelope = stage.querySelector('.envelope');
  const openers = stage.querySelectorAll('[data-action="open"]');
  const note = stage.querySelector('#note');
  const category = note.querySelector('#category');
  const text = note.querySelector('.note__text');
  const wish = note.querySelector('.wish');
  const cake = wish.querySelector('.wish__cake');
  const blow = wish.querySelector('.wish__blow');
  const message = wish.querySelector('#wish-text');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const music = document.querySelector('.music');
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  let audio;
  let volume;
  let enabled = false;
  let manuallyMuted = false;
  let pauseTimer;
  let revision = 0;

  function compose(context) {
    // 16 тактов по шесть восьмых, 36 секунд. Нули оставляют место послезвучию.
    const score = [
      [[50, 57, 66, 62], [78, 0, 81, 83, 0, 81]],
      [[49, 57, 64, 61], [76, 0, 0, 73, 0, 76]],
      [[47, 54, 62, 59], [78, 0, 74, 71, 0, 74]],
      [[43, 50, 59, 55], [79, 0, 0, 0, 78, 76]],
      [[42, 50, 57, 54], [74, 0, 78, 81, 0, 0]],
      [[40, 47, 55, 52], [83, 0, 81, 79, 0, 76]],
      [[45, 52, 62, 57], [74, 0, 76, 81, 0, 79]],
      [[45, 52, 61, 57], [76, 0, 0, 0, 0, 73]],
      [[50, 57, 66, 62], [78, 0, 81, 86, 0, 85]],
      [[47, 54, 62, 59], [83, 0, 0, 78, 0, 81]],
      [[43, 50, 59, 55], [79, 0, 83, 86, 0, 83]],
      [[42, 50, 57, 54], [81, 0, 0, 0, 78, 74]],
      [[40, 47, 55, 52], [76, 0, 79, 83, 0, 81]],
      [[45, 52, 61, 57], [79, 0, 76, 73, 0, 76]],
      [[50, 57, 66, 62], [78, 0, 76, 74, 0, 0]],
      [[50, 57, 64, 62], [0, 0, 0, 0, 69, 73]]
    ];
    const rate = 24000;
    const step = rate * 0.375;
    const buffer = context.createBuffer(1, score.length * 6 * step, rate);
    const samples = buffer.getChannelData(0);

    function chime(pitch, start, level, decay) {
      const phase = 2 * Math.PI * 440 * 2 ** ((pitch - 69) / 12) / rate;
      const fade = Math.exp(-1 / (rate * decay));
      let tail = 1;
      for (let i = 0; tail > 0.0001; i++, tail *= fade) {
        const angle = phase * i;
        const attack = Math.min(1, i / (rate * 0.012));
        const bell = Math.sin(angle) + tail * (0.22 * Math.sin(2.003 * angle)
          + 0.09 * tail * Math.sin(4.17 * angle));
        // Хвосты последних нот звучат поверх начала следующего круга.
        samples[(start + i) % samples.length] += level * attack * tail * bell;
      }
    }

    score.forEach(([chord, melody], bar) => {
      melody.forEach((pitch, beat) => {
        const start = (bar * 6 + beat) * step;
        const tone = [0, 1, 3, 2, 3, 1][beat];
        chime(chord[tone], start, beat === 0 ? 0.16 : 0.1, 0.32);
        if (pitch) chime(pitch, start + 360, beat % 3 ? 0.24 : 0.32, melody[beat + 1] ? 0.29 : 0.48);
      });
    });
    return buffer;
  }

  function indicateMusic(on) {
    enabled = on;
    music.setAttribute('aria-pressed', String(on));
    music.title = on ? 'Выключить музыку' : 'Включить музыку';
  }

  async function syncMusic() {
    const id = ++revision;
    clearTimeout(pauseTimer);
    try {
      if (!enabled || document.hidden) {
        if (!audio) return;
        volume?.gain.setTargetAtTime(0, audio.currentTime, 0.02);
        if (!document.hidden) {
          pauseTimer = setTimeout(() => audio.suspend().catch(() => {}), 160);
        } else {
          await audio.suspend();
        }
        return;
      }

      audio ??= new AudioEngine();
      await audio.resume();
      if (id !== revision) return;
      if (!volume) {
        const source = audio.createBufferSource();
        source.buffer = compose(audio);
        source.loop = true;
        volume = audio.createGain();
        volume.gain.value = 0;
        source.connect(volume);
        volume.connect(audio.destination);
        source.start();
      }
      volume.gain.setTargetAtTime(0.22, audio.currentTime, 0.045);
    } catch {
      if (id !== revision) return;
      indicateMusic(false);
      music.hidden = true;
      audio?.close().catch(() => {});
    }
  }

  if (AudioEngine) {
    music.hidden = false;
    music.addEventListener('click', () => {
      manuallyMuted = enabled;
      indicateMusic(!enabled);
      syncMusic();
    });
    document.addEventListener('visibilitychange', () => {
      if (enabled) syncMusic();
    });
  }

  const compliments = [
    'С тобой любой день теплее, даже если за окном минус и никто не вынес мусор.',
    'Сколько бы мне ни было лет, за самым важным советом я всё равно иду к тебе.',
    'У тебя редкий талант: делать обычный вторник похожим на праздник.'
  ];
  const thanks = [
    'Спасибо за завтраки, которые ждали меня на столе ещё до моего пробуждения.',
    'Спасибо за наши разговоры на кухне. С тобой даже за чашкой остывшего чая становится теплее.',
    'Спасибо, что ты всегда на моей стороне. Даже когда правда на твоей.'
  ];
  const wishes = [
    'Мам, пусть сбываются даже те желания, которые ты загадала про себя!',
    'Пусть утро начинается с улыбки, а не с будильника.',
    'Пусть обнимают чаще, а посуду моют другие!',
    'Пусть поводов для радости будет больше, чем свечек на торте.',
    'Пусть каждый день у тебя будет хоть немного времени на то, что любишь именно ты.'
  ];

  function shuffle(items) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  let deck = [];
  let current;
  let opener;

  function deal() {
    const ordinary = shuffle([
      ...compliments.map(value => ({ title: 'Комплимент', value })),
      ...thanks.map(value => ({ title: 'Спасибо', value }))
    ]);
    const special = shuffle(wishes);

    // На стыке двух колод тоже не повторяем последнюю записку.
    if (ordinary[0].value === current?.value) {
      [ordinary[0], ordinary[1]] = [ordinary[1], ordinary[0]];
    }
    return ordinary.flatMap((card, index) => index < special.length
      ? [card, { title: 'Желание', value: special[index], isWish: true }]
      : [card]);
  }

  function showNext() {
    if (!deck.length) deck = deal();
    current = deck.shift();
    category.textContent = current.title;
    text.textContent = current.isWish
      ? 'Мама, загадай желание и задуй свечку!'
      : current.value;
    wish.hidden = !current.isWish;
    message.hidden = true;
    message.textContent = '';
    blow.hidden = false;
    cake.disabled = false;
    cake.setAttribute('aria-label', 'Задуть свечку на тортике');
    cake.setAttribute('aria-expanded', 'false');
    blow.setAttribute('aria-expanded', 'false');
    note.hidden = false;
    category.focus();
  }

  function revealWish() {
    if (!current.isWish || !message.hidden) return;
    cake.setAttribute('aria-expanded', 'true');
    blow.setAttribute('aria-expanded', 'true');
    cake.setAttribute('aria-label', 'Свечка погасла');
    message.textContent = current.value;
    message.hidden = false;
    message.focus();
    cake.disabled = true;
    blow.hidden = true;
  }

  async function animate(state) {
    stage.dataset.state = state;
    if (motion.matches || !envelope.getAnimations) return;
    // Ждём только анимацию обёртки. Отмена при смене настроек тоже завершает переход.
    const animations = envelope.getAnimations();
    await Promise.allSettled(animations.map(animation => animation.finished));
  }

  async function openEnvelope(button) {
    if (!music.hidden && !enabled && !manuallyMuted) {
      indicateMusic(true);
      syncMusic();
    }
    opener = button;
    envelope.inert = true;
    await animate('opening');
    envelope.hidden = true;
    openers.forEach(control => control.setAttribute('aria-expanded', 'true'));
    stage.dataset.state = 'open';
    showNext();
  }

  async function closeEnvelope() {
    note.hidden = true;
    openers.forEach(control => control.setAttribute('aria-expanded', 'false'));
    envelope.hidden = false;
    await animate('closing');
    stage.dataset.state = 'closed';
    envelope.inert = false;
    opener.focus();
  }

  stage.addEventListener('click', event => {
    const button = event.target.closest('button[data-action]');
    if (!button || button.disabled || button.closest('[hidden]')) return;
    const { action } = button.dataset;
    const { state } = stage.dataset;
    if (state === 'closed' && action === 'open') return openEnvelope(button);
    if (state !== 'open') return;
    if (action === 'blow') revealWish();
    if (action === 'next') showNext();
    if (action === 'back') closeEnvelope();
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && stage.dataset.state === 'open') closeEnvelope();
  });
})();
