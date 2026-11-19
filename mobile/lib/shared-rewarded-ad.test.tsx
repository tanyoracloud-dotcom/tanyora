import { createElement, useEffect } from "react";
import { act, render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useSharedPlayback, type PlaybackAd, type SharedPlaybackState } from "./use-shared-playback";

// A rewarded playback ad must unlock the file only after the reward is earned.
type Listeners = Record<string, ((...args: any[]) => void)[]>;

function rewardedAd(listeners: Listeners, shown: { count: number }): PlaybackAd {
  return {
    requiresReward: true,
    subscribe: (event, callback) => {
      listeners[event] = [...(listeners[event] ?? []), callback];
      return () => { listeners[event] = (listeners[event] ?? []).filter(f => f !== callback); };
    },
    load: () => { (listeners.loaded ?? []).forEach(f => f()); },
    show: () => { shown.count += 1; return Promise.resolve(); },
  };
}

const okFile: SharedPlaybackState = { kind: "ok", name: "clip.mp4", file_type: "video", mime: null, source: "cloud", url: "https://storage.example/file" };
// Stable references: a new loadFile per render would re-run the hook's effect forever.
const loadFile = async () => okFile;
const recordView = vi.fn();

function probe(ad: PlaybackAd) {
  const value: { current?: ReturnType<typeof useSharedPlayback> } = {};
  function Probe() {
    const hook = useSharedPlayback("slug", "viewer", loadFile, () => ad, recordView);
    useEffect(() => { value.current = hook; });
    return null;
  }
  render(createElement(Probe));
  return value;
}

describe("Rewarded playback ad", () => {
  beforeEach(() => recordView.mockReset());
  it("keeps the file closed when the ad is closed before the reward is earned", async () => {
    const listeners: Listeners = {};
    const shown = { count: 0 };
    const value = probe(rewardedAd(listeners, shown));
    await waitFor(() => expect(value.current?.st.kind).toBe("ok"));
    act(() => value.current?.showAdThenOpen());
    expect(shown.count).toBe(1);
    act(() => { (listeners.closed ?? []).forEach(f => f()); });
    expect(value.current?.open).toBe(false);
    expect(value.current?.adUnavailable).toBe(false);
    expect(value.current?.adBusy).toBe(false);
    act(() => value.current?.countView());
    expect(recordView).not.toHaveBeenCalled();
  });

  it("opens the file only after the reward is earned and the ad closes", async () => {
    const listeners: Listeners = {};
    const shown = { count: 0 };
    const value = probe(rewardedAd(listeners, shown));
    await waitFor(() => expect(value.current?.st.kind).toBe("ok"));
    act(() => value.current?.showAdThenOpen());
    act(() => { (listeners.earned ?? []).forEach(f => f()); });
    act(() => { (listeners.closed ?? []).forEach(f => f()); });
    expect(value.current?.open).toBe(true);
    await act(async () => { value.current?.countView(); value.current?.countView(); });
    expect(recordView).toHaveBeenCalledTimes(1);
    expect(recordView).toHaveBeenCalledWith("slug");
  });
  it("never credits Continue or provider no-fill without a reward", async () => {
    for (const error of [{ code: "network-error" }, { code: "googleMobileAds/no-fill" }]) {
      const listeners: Listeners = {};
      const value = probe(rewardedAd(listeners, { count: 0 }));
      await waitFor(() => expect(value.current?.st.kind).toBe("ok"));
      act(() => value.current?.showAdThenOpen());
      act(() => { (listeners.error ?? []).forEach(f => f(error)); });
      act(() => value.current?.continueWithoutAd());
      expect(value.current?.open).toBe(true);
      act(() => value.current?.countView());
    }
    expect(recordView).not.toHaveBeenCalled();
  });
  it("retries a failed credited-view request without duplicating successful writes", async () => {
    const listeners: Listeners = {};
    const value = probe(rewardedAd(listeners, { count: 0 }));
    await waitFor(() => expect(value.current?.st.kind).toBe("ok"));
    recordView.mockRejectedValueOnce(new Error("network")).mockResolvedValue(undefined);
    vi.useFakeTimers();
    try {
      act(() => value.current?.showAdThenOpen());
      act(() => { (listeners.earned ?? []).forEach(f => f()); (listeners.closed ?? []).forEach(f => f()); });
      await act(async () => value.current?.countView());
      await act(async () => vi.advanceTimersByTimeAsync(1000));
      await act(async () => value.current?.countView());
      expect(recordView).toHaveBeenCalledTimes(2);
    } finally { vi.useRealTimers(); }
  });
});
