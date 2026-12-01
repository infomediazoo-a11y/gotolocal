/**
 * GoToLocal – Cloudflare Worker
 *
 * Palvelee public/-kansion staattiset tiedostot Cloudflare Workers Static Assets
 * -toiminnon kautta. Myöhemmin tähän voidaan lisätä esimerkiksi /api-reitit.
 */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Tässä vaiheessa kaikki pyynnöt palvellaan staattisista tiedostoista.
    // API-reitit voidaan lisätä tähän ennen ASSETS-kutsua.
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("GoToLocal assets binding is not configured.", {
      status: 500,
      headers: { "content-type": "text/plain; charset=utf-8" }
    });
  }
};
