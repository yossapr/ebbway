// The journey is kept in this browser's local storage and nowhere else.
const KEY = 'ebbway.journey.1';
const SETTINGS = 'ebbway.settings.1';

const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};

export const journeyFile = {
  load: () => read(KEY),
  save: (journey) => write(KEY, journey),
  clear: () => { try { localStorage.removeItem(KEY); } catch { /* storage is blocked: nothing to clear */ } },
};
export const settingsFile = {
  load: () => ({ quality: 'high', sensitivity: 1, invert: false, volume: 0.8, music: 0.7, ...read(SETTINGS) }),
  save: (settings) => write(SETTINGS, settings),
};
