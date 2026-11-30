
export default {
  async fetch(request, env) {
    const allowedOrigins = [
      "https://theanywherebusiness.com",
      "https://www.theanywherebusiness.com"
    ];

    const origin = request.headers.get("Origin");

    const corsHeaders = {
      "Access-Control-Allow-Origin": allowedOrigins.includes(origin)
        ? origin
        : "https://theanywherebusiness.com",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    };

    // Serve the normal website when someone visits the domain.
    if (request.method === "GET" || request.method === "HEAD") {
      return env.ASSETS.fetch(request);
    }

    // Handle browser preflight requests.
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders
      });
    }

    // Only accept signup submissions beyond this point.
    if (request.method !== "POST") {
      return new Response("Method not allowed", {
        status: 405,
        headers: corsHeaders
      });
    }

    try {
      const { email } = await request.json();

      if (
        !email ||
        typeof email !== "string" ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      ) {
        return Response.json(
          {
            success: false,
            message: "Please enter a valid email address."
          },
          {
            status: 400,
            headers: corsHeaders
          }
        );
      }

      if (!env.SENDER_API_TOKEN) {
        return Response.json(
          {
            success: false,
            message: "The signup service is not configured."
          },
          {
            status: 500,
            headers: corsHeaders
          }
        );
      }

      const senderResponse = await fetch(
        "https://api.sender.net/v2/subscribers",
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${env.SENDER_API_TOKEN}`,
            "Content-Type": "application/json",
            "Accept": "application/json"
          },
          body: JSON.stringify({
            email: email.trim(),
            groups: ["axBKLq"]
          })
        }
      );

      if (!senderResponse.ok) {
        return Response.json(
          {
            success: false,
            message: "Sender could not complete your signup. Please try again."
          },
          {
            status: 502,
            headers: corsHeaders
          }
        );
      }

      return Response.json(
        {
          success: true,
          message: "You're on the list. Thank you!"
        },
        {
          status: 200,
          headers: corsHeaders
        }
      );

    } catch (error) {
      return Response.json(
        {
          success: false,
          message: "Something went wrong. Please try again."
        },
        {
          status: 500,
          headers: corsHeaders
        }
      );
    }
  }
};
