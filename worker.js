
export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "https://theanywherebusiness.com",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    // Serve the actual website
    if (request.method === "GET" || request.method === "HEAD") {
      return env.ASSETS.fetch(request);
    }

    // Handle email form preflight
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return new Response("Method not allowed", {
        status: 405,
        headers: corsHeaders,
      });
    }

    try {
      const { email } = await request.json();

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return Response.json(
          { success: false, message: "Please enter a valid email address." },
          { status: 400, headers: corsHeaders }
        );
      }

      const response = await fetch("https://api.sender.net/v2/subscribers", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.SENDER_API_TOKEN}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          email,
          groups: ["axBKLq"],
        }),
      });

      if (!response.ok) {
        return Response.json(
          { success: false, message: "Subscription could not be completed." },
          { status: response.status, headers: corsHeaders }
        );
      }

      return Response.json(
        { success: true, message: "You're on the list. Thank you!" },
        { headers: corsHeaders }
      );
    } catch (error) {
      return Response.json(
        { success: false, message: "Something went wrong. Please try again." },
        { status: 500, headers: corsHeaders }
      );
    }
  },
};
