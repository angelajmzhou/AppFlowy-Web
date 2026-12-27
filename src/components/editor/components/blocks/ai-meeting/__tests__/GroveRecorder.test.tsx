import { act, fireEvent, render, screen } from '@testing-library/react';

import { keepTranscriberAwake } from '@/application/services/js-services/http/meeting-api';

import { GroveRecorder } from '../GroveRecorder';

jest.mock('@/application/services/js-services/http/meeting-api', () => ({
  keepTranscriberAwake: jest.fn(() => Promise.resolve({ awake: true })),
}));

const stopTrack = jest.fn();
const stream = () => ({ getTracks: () => [{ stop: stopTrack }], getAudioTracks: () => [{}] });

class FakeRecorder {
  mimeType = 'audio/webm;codecs=opus';
  ondataavailable?: (event: { data: Blob }) => void;
  onstop?: () => void;
  start() {
    return undefined;
  }

  stop() {
    this.ondataavailable?.({ data: new Blob(['sound']) });
    this.onstop?.();
  }
}

beforeAll(() => {
  Object.assign(global, {
    MediaRecorder: FakeRecorder,
    MediaStream: class {},
    AudioContext: class {
      createMediaStreamDestination = () => ({ stream: {} });
      createMediaStreamSource = () => ({ connect: jest.fn() });
      resume = () => Promise.resolve();
      close = () => Promise.resolve();
    },
  });
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: () => Promise.resolve(stream()) } });
  URL.createObjectURL = () => 'blob:recording';
});

it('records across a page change, keeps the transcriber awake, and hands over the file', async () => {
  jest.useFakeTimers();
  const onRecorded = jest.fn();
  const view = () => <GroveRecorder workspaceId="w" blockId="b" canStart onRecorded={onRecorded} />;
  const first = render(view());

  await act(async () => {
    fireEvent.click(screen.getByText('Record'));
  });
  expect(keepTranscriberAwake).toHaveBeenCalledTimes(1);
  first.unmount();
  act(() => {
    jest.advanceTimersByTime(60_000);
  });
  expect(keepTranscriberAwake).toHaveBeenCalledTimes(2);

  render(view());
  await act(async () => {
    fireEvent.click(screen.getByText('Stop and write notes'));
  });
  expect(onRecorded.mock.calls[0][0].name).toMatch(/^Meeting .*\.webm$/);
  expect(stopTrack).toHaveBeenCalled();
  act(() => {
    jest.advanceTimersByTime(120_000);
  });
  expect(keepTranscriberAwake).toHaveBeenCalledTimes(2);
  jest.useRealTimers();
});
