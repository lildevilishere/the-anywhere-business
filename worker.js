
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
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS, HEAD",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    };

    // Allow browser preflight requests.
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders
      });
    }

    // Diagnostic endpoint: checks the secret and Sender API connection.
    if (
      request.method === "GET" &&
      new URL(request.url).pathname === "/__sender-check"
    ) {
      if (!env.SENDER_API_TOKEN) {
        return Response.json(
          {
            success: false,
            step: "Cloudflare secret",
            message: "SENDER_API_TOKEN is not available to this Worker."
          },
          {
            status: 500,
            headers: corsHeaders
          }
        );
      }

      try {
        const senderResponse = await fetch(
          "https://api.sender.net/v2/groups?page=1&limit=1",
          {
            method: "GET",
            headers: {
              "Authorization": `Bearer ${env.SENDER_API_TOKEN}`,
              "Content-Type": "application/json",
              "Accept": "application/json"
            }
          }
        );

        if (!senderResponse.ok) {
          return Response.json(
            {
              success: false,
              step: "Sender API authentication",
              senderStatus: senderResponse.status,
              message: senderResponse.status === 401
                ? "Sender rejected the API token. Check that the token is valid."
                : "Sender returned an error. Check the status code."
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
            step: "Sender API connection",
            message: "Cloudflare can read the secret and authenticate with Sender."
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
            step: "Sender API connection",
            message: "The Worker could not reach Sender."
          },
          {
            status: 502,
            headers: corsHeaders
          }
        );
      }
    }

    // Serve the website normally.
    if (request.method === "GET" || request.method === "HEAD") {
      return env.ASSETS.fetch(request);
    }

    // Accept signup submissions.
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
            groups: ["axBKLq"],
            trigger_automation: false
          })
        }
      );

      const senderResult = await senderResponse.json();

      if (!senderResponse.ok || senderResult.success !== true) {
        return Response.json(
          {
            success: false,
            message: "Sender could not complete your signup. Please try again.",
            senderStatus: senderResponse.status,
            senderError: senderResult.message || senderResult.errors || null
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
