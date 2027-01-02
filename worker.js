export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === 'makeapp.top') {
      url.hostname = 'www.makeapp.top';
      return Response.redirect(url.toString(), 301);
    }
    return env.ASSETS.fetch(request);
  },
};
