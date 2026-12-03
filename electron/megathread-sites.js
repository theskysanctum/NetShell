'use strict'

// The sites in r/Piracy's megathread (https://rentry.co/5sahc), taken from the pages it links to.
// The megathread is a community list, kept by the subreddit's moderators and edited as sites come
// and go; it hosts nothing itself.
//
// Only its anime, movies and TV, books and music pages were read, and on each only the sections that
// point at a site. The sort is the type the FMHY harvest gives the same shelf, so these tiles sit
// beside FMHY rows rather than in Other. Every row is free: the megathread lists sites that are
// watched, read or downloaded without paying.
//
// Every id is prefixed mt- so these can be told apart from the shipped few, and nothing here is
// fetched at build time: the list is the harvest, checked into the repo.
//
// Regenerate with npm run megathread (scripts/megathread-harvest.js). Edits made here by hand are
// lost to it.
//
// 113 sites: Video 57, Music 32, Books 24.

module.exports = [
  // Video — 57
  // anime-streaming — 11
  { id: 'mt-tokyoinsider-com', name: 'Tokyo Insider', url: 'https://www.tokyoinsider.com/', kind: 'video', type: 'anime-streaming', tier: 'free' },
  { id: 'mt-hi10anime-com', name: 'Hi10 Anime', url: 'https://hi10anime.com/', kind: 'video', type: 'anime-streaming', tier: 'free' },
  { id: 'mt-miruro-tv', name: 'Miruro', url: 'https://www.miruro.tv/', kind: 'video', type: 'anime-streaming', tier: 'free' },
  { id: 'mt-animenosub-to', name: 'AnimeNoSub', url: 'https://animenosub.to/', kind: 'video', type: 'anime-streaming', tier: 'free' },
  { id: 'mt-flixer-su', name: 'Flixer', url: 'https://flixer.su/', kind: 'video', type: 'anime-streaming', tier: 'free' },
  { id: 'mt-wcofun-org', name: 'WcoFun', url: 'https://wcofun.org/', kind: 'video', type: 'anime-streaming', tier: 'free' },
  { id: 'mt-animexin-vip', name: 'AnimeXin', url: 'https://animexin.vip/', kind: 'video', type: 'anime-streaming', tier: 'free' },
  { id: 'mt-subsplease-org', name: 'SubsPlease', url: 'https://subsplease.org/', kind: 'video', type: 'anime-streaming', tier: 'free' },
  { id: 'mt-drevosindex-com', name: 'Drevos Index', url: 'https://drevosindex.com/', kind: 'video', type: 'anime-streaming', tier: 'free' },
  { id: 'mt-erai-raws-info', name: 'Erai-raws', url: 'https://www.erai-raws.info/', kind: 'video', type: 'anime-streaming', tier: 'free' },
  { id: 'mt-share-acgnx-se', name: 'Project AcgnX', url: 'https://share.acgnx.se/', kind: 'video', type: 'anime-streaming', tier: 'free' },
  // live-tv — 1
  { id: 'mt-v1-gostreameast-link', name: 'StreamEast', url: 'https://v1.gostreameast.link/', kind: 'video', type: 'live-tv', tier: 'free' },
  // video-streaming — 11
  { id: 'mt-worldscinema-org', name: 'Cinema of the World', url: 'https://worldscinema.org/', kind: 'video', type: 'video-streaming', tier: 'free' },
  { id: 'mt-lightdl-xyz', name: 'LIGHT DOWNLOADS', url: 'https://lightdl.xyz/', kind: 'video', type: 'video-streaming', tier: 'free' },
  { id: 'mt-pahe-ink', name: 'Pahe', url: 'https://pahe.ink/', kind: 'video', type: 'video-streaming', tier: 'free' },
  { id: 'mt-psarips-is', name: 'PSArips', url: 'https://psarips.is/', kind: 'video', type: 'video-streaming', tier: 'free' },
  { id: 'mt-free-movies-to', name: 'the movie channel', url: 'https://free-movies.to/', kind: 'video', type: 'video-streaming', tier: 'free' },
  { id: 'mt-1tamilmv-fi', name: 'TamilMV', url: 'https://1tamilmv.fi/', kind: 'video', type: 'video-streaming', tier: 'free' },
  { id: 'mt-1vegamovies-cc', name: 'Vegamovies', url: 'https://1vegamovies.cc/', kind: 'video', type: 'video-streaming', tier: 'free' },
  { id: 'mt-eztvx-to', name: 'EZTV', url: 'https://eztvx.to/', kind: 'video', type: 'video-streaming', tier: 'free' },
  { id: 'mt-1337x-to', name: '1337x Movies', url: 'https://1337x.to/movie-library/1/', kind: 'video', type: 'video-streaming', tier: 'free' },
  { id: 'mt-yts-pw', name: 'YTS', url: 'https://yts.pw/', kind: 'video', type: 'video-streaming', tier: 'free' },
  { id: 'mt-limetorrents-lol', name: 'LimeTorrents', url: 'https://www.limetorrents.lol/', kind: 'video', type: 'video-streaming', tier: 'free' },
  // drama-streaming — 4
  { id: 'mt-asiaflix-in', name: 'Asiaflix', url: 'https://asiaflix.in/', kind: 'video', type: 'drama-streaming', tier: 'free' },
  { id: 'mt-kisskh-co', name: 'kisskh', url: 'https://kisskh.co/', kind: 'video', type: 'drama-streaming', tier: 'free' },
  { id: 'mt-dramaday-me', name: 'Dramaday', url: 'https://dramaday.me/', kind: 'video', type: 'drama-streaming', tier: 'free' },
  { id: 'mt-mkvdrama-org', name: 'MkvDrama', url: 'https://mkvdrama.org/', kind: 'video', type: 'drama-streaming', tier: 'free' },
  // stream-aggregators — 30
  { id: 'mt-hydrahd-io', name: 'HydraHD', url: 'https://hydrahd.io/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-shiopa-com', name: 'Shiopa', url: 'https://shiopa.com/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-watch-spencerdevs-xyz', name: 'SpenFlix', url: 'https://watch.spencerdevs.xyz/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-321movies-co-uk', name: '321Movies', url: 'https://321movies.co.uk/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-7reels-cc', name: '7reels', url: 'https://7reels.cc/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-apexmovies-net', name: 'ApexMovies', url: 'https://apexmovies.net/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-cinejoy-to', name: 'Cinejoy', url: 'https://cinejoy.to/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-cinema-bz', name: 'Cinema.bz', url: 'https://cinema.bz/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-cine-su', name: 'Cinesu', url: 'https://cine.su/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-cinezo-net', name: 'Cinezo', url: 'https://cinezo.net/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-cornclick-com', name: 'CornClick', url: 'https://cornclick.com/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-dashflix-top', name: 'Dashflix', url: 'https://dashflix.top/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-donkey-to', name: 'Donkey', url: 'https://donkey.to/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-duafile-com', name: 'Duafile', url: 'https://duafile.com/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-filmex-to', name: 'Filmex', url: 'https://filmex.to/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-flickystream-mov', name: 'FlickyStream', url: 'https://flickystream.mov/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-flystream-pk', name: 'Fly Stream', url: 'https://flystream.pk/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-huzske-com', name: 'Huzske', url: 'https://huzske.com/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-latestmovies-net', name: 'LatestMovies', url: 'https://latestmovies.net/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-m-zone-org', name: 'M-Zone', url: 'https://m-zone.org/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-mapple-tv', name: 'Mapple', url: 'https://mapple.tv/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-movish-to', name: 'Movish', url: 'https://movish.to/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-musicbrainz-tech', name: 'MusicBrainz.Tech', url: 'https://musicbrainz.tech/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-redflix-one', name: 'Redflix', url: 'https://redflix.one/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-screenopps-com', name: 'Screenopps', url: 'https://screenopps.com/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-uniquestream-net', name: 'UniqueStream', url: 'https://uniquestream.net/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-vivarium-su', name: 'Vivarium', url: 'https://vivarium.su/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-vidplay-top', name: 'VidPlay', url: 'https://vidplay.top/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-yesmovies-ag', name: 'YesMovies', url: 'https://yesmovies.ag/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  { id: 'mt-yoyomovies-net', name: 'YoYoMovies', url: 'https://yoyomovies.net/', kind: 'video', type: 'stream-aggregators', tier: 'free' },
  // Music — 32
  // download-sites — 31
  { id: 'mt-antra-hoshi-cfd', name: 'Antra', url: 'https://antra.hoshi.cfd/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-azmp3-cc', name: 'AZMP3', url: 'https://azmp3.cc/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-bestmp3converter-com', name: 'BestMP3Converter', url: 'https://www.bestmp3converter.com/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-cnvmp3-com', name: 'CnvMP3', url: 'https://cnvmp3.com/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-cobalt-tools', name: 'cobalt', url: 'https://cobalt.tools/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-deezmate-com', name: 'DeezMate', url: 'https://deezmate.com/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-doubledouble-top', name: 'DoubleDouble', url: 'https://doubledouble.top/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-downloadmusicschool-com', name: 'Download from Bandcamp', url: 'https://downloadmusicschool.com/bandcamp/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-downloadsound-cloud', name: 'downloadsound.cloud', url: 'https://downloadsound.cloud/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-en2-freemp3-tube', name: 'Free MP3', url: 'https://en2.freemp3.tube/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-ivigo-cc', name: 'iViGo', url: 'https://ivigo.cc/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-locoloader-com', name: 'Locoloader', url: 'https://www.locoloader.com/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-lucida-to', name: 'lucida', url: 'https://lucida.to/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-oneforalldownloader-com', name: 'OFA Downloader', url: 'https://oneforalldownloader.com/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-spotidownloader-com', name: 'SpotiDownloader', url: 'https://spotidownloader.com/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-spotifymate-com', name: 'SpotifyMate', url: 'https://spotifymate.com/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-squid-wtf', name: 'SQUID.WTF', url: 'https://squid.wtf/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-theoz-wiki', name: 'TheOz', url: 'https://theoz.wiki/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-ytiz-xyz', name: 'YTiz', url: 'https://ytiz.xyz/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-ytmdl-deepjyoti30-dev', name: 'Ytmdl Web', url: 'https://ytmdl.deepjyoti30.dev/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-ytmp3hub-com', name: 'YTMP3Hub', url: 'https://ytmp3hub.com/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-3ost-ru', name: '3ost', url: 'https://3ost.ru/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-animethemes-moe', name: 'AnimeThemes', url: 'https://animethemes.moe/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-anitousen-com', name: 'AniTousen', url: 'https://anitousen.com/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-download-soundtracks-com', name: 'Download Soundtracks', url: 'https://download-soundtracks.com/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-jpopsingles-eu', name: 'JPop Singles', url: 'https://www.jpopsingles.eu/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-kojima48-blogspot-com', name: 'Kojima48', url: 'https://kojima48.blogspot.com/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-web-ligaudio-ru', name: 'LightAudio', url: 'https://web.ligaudio.ru/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-mikudb-moe', name: 'MikuDB', url: 'https://mikudb.moe/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-mp3vanced-online', name: 'MP3Vanced', url: 'https://mp3vanced.online/', kind: 'music', type: 'download-sites', tier: 'free' },
  { id: 'mt-squid-board-org', name: 'SquidBoard', url: 'https://www.squid-board.org/', kind: 'music', type: 'download-sites', tier: 'free' },
  // streaming-sites — 1
  { id: 'mt-madnessbeat-club', name: 'MadnessBeat', url: 'https://madnessbeat.club/', kind: 'music', type: 'streaming-sites', tier: 'free' },
  // Books — 24
  // light-novels — 1
  { id: 'mt-novelbuddy-com', name: 'NovelBuddy', url: 'https://novelbuddy.com/', kind: 'books', type: 'light-novels', tier: 'free' },
  // downloading — 15
  { id: 'mt-annas-archive-gl', name: 'Anna\'s Archive', url: 'https://annas-archive.gl/', kind: 'books', type: 'downloading', tier: 'free' },
  { id: 'mt-liber3-eth-limo', name: 'Liber3', url: 'https://liber3.eth.limo/', kind: 'books', type: 'downloading', tier: 'free' },
  { id: 'mt-librarygenesis-net', name: 'Library Genesis', url: 'https://librarygenesis.net/', kind: 'books', type: 'downloading', tier: 'free' },
  { id: 'mt-z-lib-gd', name: 'Z-Library', url: 'https://z-lib.gd/', kind: 'books', type: 'downloading', tier: 'free' },
  { id: 'mt-coursesbag-com', name: 'Courses Bag', url: 'https://coursesbag.com/', kind: 'books', type: 'downloading', tier: 'free' },
  { id: 'mt-ebook-hunter-org', name: 'ebook-hunter', url: 'https://ebook-hunter.org/', kind: 'books', type: 'downloading', tier: 'free' },
  { id: 'mt-forcoder-net', name: 'ForCoder', url: 'https://forcoder.net/', kind: 'books', type: 'downloading', tier: 'free' },
  { id: 'mt-freecoursesite-com', name: 'FreeCourseSite', url: 'https://freecoursesite.com/', kind: 'books', type: 'downloading', tier: 'free' },
  { id: 'mt-freeeducationweb-com', name: 'FreeEducationWeb', url: 'https://freeeducationweb.com/', kind: 'books', type: 'downloading', tier: 'free' },
  { id: 'mt-manybooks-net', name: 'Manybooks', url: 'https://manybooks.net/', kind: 'books', type: 'downloading', tier: 'free' },
  { id: 'mt-musopen-org', name: 'Musopen', url: 'https://musopen.org/', kind: 'books', type: 'downloading', tier: 'free' },
  { id: 'mt-noobsubs-com', name: 'NoobSubs', url: 'https://www.noobsubs.com/', kind: 'books', type: 'downloading', tier: 'free' },
  { id: 'mt-online-courses-club', name: 'Online Courses', url: 'https://online-courses.club/', kind: 'books', type: 'downloading', tier: 'free' },
  { id: 'mt-sci-hub-su', name: 'Sci-Hub', url: 'https://sci-hub.su/', kind: 'books', type: 'downloading', tier: 'free' },
  { id: 'mt-welib-org', name: 'WeLib', url: 'https://welib.org/', kind: 'books', type: 'downloading', tier: 'free' },
  // pdf-search — 2
  { id: 'mt-ravebooksearch-com', name: 'Rave Book Search', url: 'https://ravebooksearch.com/', kind: 'books', type: 'pdf-search', tier: 'free' },
  { id: 'mt-recherche-ebook-fr', name: 'Recherche Ebook', url: 'https://recherche-ebook.fr/', kind: 'books', type: 'pdf-search', tier: 'free' },
  // streaming — 6
  { id: 'mt-appaudiobooks-com', name: 'AppAudioBooks', url: 'https://appaudiobooks.com/', kind: 'books', type: 'streaming', tier: 'free' },
  { id: 'mt-bigaudiobooks-com', name: 'Big AudioBooks', url: 'https://bigaudiobooks.com/', kind: 'books', type: 'streaming', tier: 'free' },
  { id: 'mt-digitalbook-io', name: 'Digitalbook', url: 'https://www.digitalbook.io/', kind: 'books', type: 'streaming', tier: 'free' },
  { id: 'mt-fulllengthaudiobooks-net', name: 'FullLengthAudiobooks', url: 'https://fulllengthaudiobooks.net/', kind: 'books', type: 'streaming', tier: 'free' },
  { id: 'mt-goldenaudiobook-com', name: 'GoldenAudiobook', url: 'https://goldenaudiobook.com/', kind: 'books', type: 'streaming', tier: 'free' },
  { id: 'mt-hdaudiobooks-com', name: 'HD Audio Books', url: 'https://hdaudiobooks.com/', kind: 'books', type: 'streaming', tier: 'free' },
]
