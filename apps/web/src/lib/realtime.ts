import { io, type Socket } from "socket.io-client";
import { API_URL } from "./api";
import { tokenStore } from "./tokens";

export function createRealtimeSocket(): Socket {
  return io(API_URL, {
    autoConnect: false,
    transports: ["websocket"],
    auth: (callback: (data: object) => void) => {
      callback({ token: tokenStore.get().accessToken });
    },
  });
}

// Backward-compatible name used by the project page.
export const createProjectSocket = createRealtimeSocket;
