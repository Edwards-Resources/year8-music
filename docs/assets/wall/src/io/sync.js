// Cross-window state sync over postMessage. Chosen over BroadcastChannel
// because it works off a direct window reference rather than relying on
// same-origin channel semantics, which are more predictable here since the
// teacher window is the one that opens the board window and always holds
// a handle to it.
//
// Protocol is two message types:
//   { type: "ready" }              board -> teacher, sent once on load
//   { type: "state", payload }     teacher -> board, the full class file
//
// The board always gets the *full* class file, never a diff: class files
// are small, and sending the whole thing means a board window that reloads
// mid-lesson (projector hiccup, window closed by accident) re-syncs itself
// the moment it re-announces "ready", with no other coordination needed.

export function openBoardWindow(url = "board.html") {
  return window.open(url, "bump-it-up-wall-board", "popup,width=1280,height=720");
}

export function connectTeacherToBoard(boardWindowRef, getState) {
  function send(state) {
    boardWindowRef?.postMessage({ type: "state", payload: state }, window.location.origin);
  }

  function handleMessage(event) {
    if (event.origin !== window.location.origin) return;
    if (event.source !== boardWindowRef) return;
    if (event.data?.type === "ready") send(getState());
  }

  window.addEventListener("message", handleMessage);
  return {
    send,
    disconnect: () => window.removeEventListener("message", handleMessage),
  };
}

export function connectBoardToTeacher(onState) {
  function handleMessage(event) {
    if (event.origin !== window.location.origin) return;
    if (event.source !== window.opener) return;
    if (event.data?.type === "state") onState(event.data.payload);
  }

  window.addEventListener("message", handleMessage);
  window.opener?.postMessage({ type: "ready" }, window.location.origin);

  return {
    disconnect: () => window.removeEventListener("message", handleMessage),
  };
}
