/**
 * The server treats a socket `leave` (lobby or room channel) as walking out of
 * a live caro match, which forfeits it. While a match or an outgoing challenge
 * may be live, sockets close without saying `leave`; the server then keeps the
 * seat and the turn timer decides.
 */
let held = false;

export function setCaroHold(next: boolean): void {
  held = next;
}

export function caroHoldsSeat(): boolean {
  return held;
}
