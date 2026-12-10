import { io, type Socket } from "socket.io-client";
import { API_URL } from "./api";
import { tokenStore } from "./tokens";

export function createProjectSocket(): Socket {
  return io(API_URL, {
    autoConnect: false,
    transports: ["websocket"],
    auth: (callback: (data: object) => void) => {
      callback({ token: tokenStore.get().accessToken });
    },
  });
}
