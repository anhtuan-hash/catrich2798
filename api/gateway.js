import { isMainBrianHost } from '../src/data/mainSiteModulePolicy.js';
import briefingWeather from '../serverless-handlers/_briefing-weather.js';
import checkEmbed from '../serverless-handlers/_check-embed.js';
import googleDriveHomeroomBackup from '../serverless-handlers/_google-drive-homeroom-backup.js';
import weeklyPracticeDriveAction from '../serverless-handlers/_weekly-practice-drive-action.js';
import weeklyPracticeFile from '../serverless-handlers/_weekly-practice-file.js';
import workHubArchiveResource from '../serverless-handlers/_work-hub-archive-resource.js';
import workHubFileAccess from '../serverless-handlers/_work-hub-file-access.js';
import workHubFileAction from '../serverless-handlers/_work-hub-file-action.js';
import workHubFile from '../serverless-handlers/_work-hub-file.js';
import questionBank from '../serverless-handlers/_question-bank.js';
import youtubeSearch from '../serverless-handlers/_youtube-search.js';
import questatlasLive from '../serverless-handlers/_questatlas-live.js';
import clientErrorReport from '../serverless-handlers/_client-error-report.js';
import galleryGuest from '../serverless-handlers/gallery-guest.js';
import galleryStaff from '../serverless-handlers/gallery-staff.js';
import museumLive from '../serverless-handlers/museum-live.js';
import museumArtwork from '../serverless-handlers/museum-artwork.js';

import pekTimetableSync from '../serverless-handlers/_pek-timetable-sync.js';
import pekTimetable from '../serverless-handlers/pek-timetable-sync.js';

import learningRace from '../serverless-handlers/_learning-race.js';

const handlers = Object.freeze({
  'learning-race': learningRace,
  'pek-timetable': pekTimetable,
  'pek-timetable-sync': pekTimetableSync,
  'briefing-weather': briefingWeather,
  'check-embed': checkEmbed,
  'google-drive-homeroom-backup': googleDriveHomeroomBackup,
  'weekly-practice-drive-action': weeklyPracticeDriveAction,
  'weekly-practice-file': weeklyPracticeFile,
  'work-hub-archive-resource': workHubArchiveResource,
  'work-hub-file-access': workHubFileAccess,
  'work-hub-file-action': workHubFileAction,
  'work-hub-file': workHubFile,
  'question-bank': questionBank,
  'youtube-search': youtubeSearch,
  'questatlas-live': questatlasLive,
  'client-error-report': clientErrorReport,
  'gallery-guest': galleryGuest,
  'gallery-staff': galleryStaff,
  'museum-live': museumLive,
  'museum-artwork': museumArtwork,
});

export default async function gateway(req, res) {
  const key = String(req.query?.handler || '').trim();
  if (isMainBrianHost(req.headers?.host) && ['gallery-guest', 'gallery-staff', 'museum-live', 'museum-artwork'].includes(key)) {
    res.statusCode = 410;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.end(JSON.stringify({ error: 'Museum module disabled on this site' }));
  }
  const selected = handlers[key];
  if (!selected) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.end(JSON.stringify({ error: 'API route not found' }));
  }
  return selected(req, res);
}
