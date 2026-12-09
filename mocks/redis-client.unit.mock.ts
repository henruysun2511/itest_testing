/**
 * Unit-only replacement for the backend's eagerly connected Redis singleton.
 * Unit tests must inject their own Redis/queue doubles; never open sockets here.
 */
function unexpectedRedisCall(): never {
  throw new Error('Unit test attempted to use the shared Redis client; inject a Redis mock instead.');
}

export default Object.freeze({
  connect: unexpectedRedisCall,
  duplicate: unexpectedRedisCall,
  disconnect: unexpectedRedisCall,
});
