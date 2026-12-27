// Pause live meeting capture on Web. File and caption imports use separate workflows.
export const WEB_LIVE_MEETINGS_ENABLED = false;

// Grove's own server transcribes and summarizes meetings, whatever AppFlowy
// reports about its AI features.
export const GROVE_MEETINGS_ENABLED = true;

// A local user action may open the audio-source chooser after navigation. This
// intent is never synced into a document, where it could record a collaborator.
const starts = new Set<string>();

export function requestMeetingStart(viewId: string) {
  starts.add(viewId);
}

export function consumeMeetingStart(viewId: string) {
  return starts.delete(viewId);
}
