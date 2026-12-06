'use strict';

/*
 * App-Katalog für die Quickline TV-Box (Sagemcom M387_QL).
 * Die Box startet Apps nur über Deep Links – Play-Store-Links (market://) lehnt sie ab.
 * tested: true = auf einer Quickline-Box bestätigt.
 * Neue Apps: siehe README, Abschnitt „Neue App hinzufügen“.
 */
const APPS = [
  { id: 'netflix', name: 'Netflix', appLink: 'https://www.netflix.com/title', package: 'com.netflix.ninja', tested: true },
  { id: 'youtube', name: 'YouTube', appLink: 'https://www.youtube.com', package: 'com.google.android.youtube.tv', tested: true },
  { id: 'primevideo', name: 'Prime Video', appLink: 'https://app.primevideo.com', package: 'com.amazon.amazonvideo.livingroom', tested: true },
  { id: 'playsuisse', name: 'Play Suisse', appLink: 'https://www.playsuisse.ch/de/show', package: 'ch.srgssr.playsuisse.tv', tested: true },
  { id: 'playsrf', name: 'Play SRF', appLink: 'playsrf://home', package: 'ch.srf.mobile.srfplayer', tested: true },
  { id: 'sky', name: 'Sky', appLink: 'sky-ch-tv://entry-point', package: 'homedia.sky.sport', tested: true },
  { id: 'zdftivi', name: 'ZDFtivi', appLink: 'zdftivi://', package: 'de.zdf.mediathek.tivi', tested: true },
  { id: 'toggo', name: 'Toggo', appLink: 'toggo://', package: 'de.toggo', tested: true },
  { id: 'kika', name: 'KiKA', appLink: 'ardkika://kika.de/', package: 'de.kika.player.androidtv', tested: true },
  { id: 'disneyplus', name: 'Disney+', appLink: 'https://www.disneyplus.com', package: 'com.disney.disneyplus', tested: false },
  { id: 'spotify', name: 'Spotify', appLink: 'spotify://', package: 'com.spotify.tv.android', tested: false },
  { id: 'plex', name: 'Plex', appLink: 'plex://', package: 'com.plexapp.android', tested: false },
];

const DEFAULT_APPS = ['netflix', 'youtube'];

module.exports = { APPS, DEFAULT_APPS };
