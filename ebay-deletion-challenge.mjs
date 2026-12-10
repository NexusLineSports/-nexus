import {createHash} from 'node:crypto';
/** eBay endpoint challenge. This module is not a deployed notification endpoint.
 * Production POST processing must verify signatures and persist completed deletion work.
 */
export function challengeResponse(challenge, verificationToken, endpoint) {
 if(typeof challenge!=='string'||!challenge||challenge.length>4096)throw new TypeError('Invalid challenge');
 if(typeof verificationToken!=='string'||!/^[-A-Za-z0-9_]{32,80}$/.test(verificationToken))throw new TypeError('Invalid verification token');
 const url=new URL(endpoint);
 if(url.protocol!=='https:'||url.username||url.password||url.hash||url.search)throw new TypeError('Invalid registered endpoint');
 return {challengeResponse:createHash('sha256').update(challenge,'utf8').update(verificationToken,'utf8').update(endpoint,'utf8').digest('hex')};
}
