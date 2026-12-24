import PocketBase from "pocketbase";

// Requests go to /pb on this site. next.config.mjs forwards them to PocketBase.
export const pb = new PocketBase("/pb");
pb.autoCancellation(false);
