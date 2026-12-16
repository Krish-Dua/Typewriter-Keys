const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { uIOhook, UiohookKey } = require('uiohook-napi');
const { AudioContext } = require('node-web-audio-api');
const SysTray = require('systray2').default;

const RUN_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
const APP_NAME = 'TypewriterKeys';
const VBS_PATH = path.join(__dirname, 'Typewriter.vbs');
const ICON_PATH = path.join(__dirname, 'typewriter.ico');

const ctx = new AudioContext();
const sr = ctx.sampleRate;

const master = ctx.createGain();
master.gain.setValueAtTime(1.55, 0);

const lowpass = ctx.createBiquadFilter();
lowpass.type = 'lowpass';
lowpass.frequency.setValueAtTime(2200, 0);
lowpass.Q.setValueAtTime(0.7, 0);
master.connect(lowpass).connect(ctx.destination);

function createBandpass(freq, q) {
    const w0 = (2 * Math.PI * freq) / sr;
    const alpha = Math.sin(w0) / (2 * q);
    const a0 = 1 + alpha;
    return {
        b0: alpha / a0,
        b2: -alpha / a0,
        a1: (-2 * Math.cos(w0)) / a0,
        a2: (1 - alpha) / a0,
    };
}

function makeKeyBuffer(dur, { f0 = 0, f1 = 0, fAmp = 0.75, bodyHz, bodyVol, tapHz, tapVol }) {
    const len = Math.floor(sr * dur);
    const buf = ctx.createBuffer(1, len, sr);
    const out = buf.getChannelData(0);

    const k1 = createBandpass(bodyHz, 1.4);
    const k2 = createBandpass(tapHz, 1.2);
    let x1 = 0, x2 = 0, y1a = 0, y2a = 0, y1b = 0, y2b = 0, phase = 0;

    for (let i = 0; i < len; i++) {
        const t = i / sr;
        const x0 = Math.random() * 2 - 1;
        const body = k1.b0 * x0 + k1.b2 * x2 - k1.a1 * y1a - k1.a2 * y2a;
        const tap = k2.b0 * x0 + k2.b2 * x2 - k2.a1 * y1b - k2.a2 * y2b;

        x2 = x1;
        x1 = x0;
        y2a = y1a;
        y1a = body;
        y2b = y1b;
        y1b = tap;

        let sample = body * bodyVol * Math.exp(-t * 115) + tap * tapVol * Math.exp(-t * 210);
        if (f0) {
            const freq = f1 + (f0 - f1) * Math.exp(-t * 88);
            phase += (2 * Math.PI * freq) / sr;
            sample += Math.sin(phase) * fAmp * Math.exp(-t * 85);
        }
        out[i] = Math.max(-1, Math.min(1, sample));
    }
    return buf;
}

function makeBellBuffer() {
    const len = Math.floor(sr * 1.15);
    const buf = ctx.createBuffer(1, len, sr);
    const out = buf.getChannelData(0);

    for (let i = 0; i < len; i++) {
        const t = i / sr;
        const env = Math.exp(-t * 6.5);
        out[i] = env * (
            0.30 * Math.sin(2 * Math.PI * 2093 * t) +
            0.16 * Math.sin(2 * Math.PI * 4186 * t) +
            0.06 * Math.sin(2 * Math.PI * 6279 * t)
        );
    }
    return buf;
}

const bellBuffer = makeBellBuffer();

const sounds = {
    key: Array.from({ length: 4 }, () => makeKeyBuffer(0.06, { f0: 138, f1: 44, fAmp: 0.85, bodyHz: 600, bodyVol: 1.2, tapHz: 1450, tapVol: 0.30 })),
    space: [makeKeyBuffer(0.085, { f0: 98, f1: 35, fAmp: 1.05, bodyHz: 390, bodyVol: 1.45, tapHz: 1000, tapVol: 0.22 })],
    backspace: [makeKeyBuffer(0.06, { f0: 158, f1: 50, fAmp: 0.85, bodyHz: 740, bodyVol: 1.1, tapHz: 1500, tapVol: 0.28 })],
    keyup: Array.from({ length: 2 }, () => makeKeyBuffer(0.025, { bodyHz: 800, bodyVol: 0.26, tapHz: 1400, tapVol: 0.10 })),
};

const KEY_KIND = {
    [UiohookKey.Space]: 'space',
    [UiohookKey.Enter]: 'enter',
    [UiohookKey.NumpadEnter]: 'enter',
    [UiohookKey.Backspace]: 'backspace',
};

const pressed = new Set();
const jitter = (spread) => 1 + (Math.random() - 0.5) * spread;

let muted = false;
let keyupEnabled = true;
let tray;

function runReg(args) {
    try {
        execFileSync('reg', args, { stdio: 'ignore', windowsHide: true });
        return true;
    } catch {
        return false;
    }
}

function isStartupEnabled() {
    return runReg(['query', RUN_KEY, '/v', APP_NAME]);
}

function setStartup(enable) {
    const args = enable
        ? ['add', RUN_KEY, '/v', APP_NAME, '/t', 'REG_SZ', '/d', `wscript.exe "${VBS_PATH}"`, '/f']
        : ['delete', RUN_KEY, '/v', APP_NAME, '/f'];
    return runReg(args);
}

function play(kind) {
    if (muted) return;
    if (ctx.state === 'suspended') ctx.resume();

    if (kind === 'enter') {
        const bell = ctx.createBufferSource();
        bell.buffer = bellBuffer;
        bell.connect(ctx.destination);
        bell.start();
    }

    const variants = sounds[kind === 'enter' ? 'key' : kind];
    const src = ctx.createBufferSource();
    src.buffer = variants[Math.floor(Math.random() * variants.length)];
    src.playbackRate.value = jitter(0.08);

    const gain = ctx.createGain();
    gain.gain.value = jitter(0.10);
    src.connect(gain).connect(master);
    src.start();
}

function setChecked(item, checked) {
    item.checked = checked;
    tray.sendAction({ type: 'update-item', item });
}

async function shutdown() {
    uIOhook.stop();
    if (tray && tray.process && !tray.killed) await tray.kill(false);
    await ctx.close();
    process.exit(0);
}

ctx.resume().then(() => {
    uIOhook.on('keydown', (e) => {
        if (pressed.size > 6 || e.keycode === UiohookKey.Meta || e.keycode === UiohookKey.MetaRight) {
            pressed.clear();
        }
        if (pressed.has(e.keycode)) return;
        pressed.add(e.keycode);
        play(KEY_KIND[e.keycode] || 'key');
    });

    uIOhook.on('keyup', (e) => {
        if (pressed.delete(e.keycode) && keyupEnabled) play('keyup');
    });

    uIOhook.start();

    const soundItem = { title: 'Sound Enabled', tooltip: 'Mute or unmute sound', checked: true, enabled: true };
    const keyupItem = { title: 'Key-up Clack', tooltip: 'Toggle release sound', checked: true, enabled: true };
    const startupItem = { title: 'Start with Windows', tooltip: 'Run on login', checked: isStartupEnabled(), enabled: true };
    const quitItem = { title: 'Quit', tooltip: 'Exit TypewriterKeys', checked: false, enabled: true };

    tray = new SysTray({
        menu: {
            icon: fs.existsSync(ICON_PATH) ? fs.readFileSync(ICON_PATH).toString('base64') : '',
            title: '',
            tooltip: 'TypewriterKeys',
            items: [soundItem, keyupItem, startupItem, SysTray.separator, quitItem],
        },
        copyDir: false,
    });

    tray.onClick((action) => {
        const clicked = action.item.title;

        if (clicked === 'Sound Enabled') {
            muted = !muted;
            setChecked(soundItem, !muted);
        } else if (clicked === 'Key-up Clack') {
            keyupEnabled = !keyupEnabled;
            setChecked(keyupItem, keyupEnabled);
        } else if (clicked === 'Start with Windows') {
            const enable = !startupItem.checked;
            if (setStartup(enable)) setChecked(startupItem, enable);
        } else if (clicked === 'Quit') {
            shutdown();
        }
    });

    console.log('TypewriterKeys tray app running.');
});

process.on('SIGINT', shutdown);
