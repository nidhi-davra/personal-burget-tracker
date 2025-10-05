import { NextRequest, NextResponse } from "next/server";

type RecaptchaResponse = {
  success: boolean;
  score?: number;
  action?: string;
  challenge_ts?: string;
  hostname?: string;
  "error-codes"?: string[];
};

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const token: string | undefined = body?.token;
    const action: string | undefined = body?.action;

    if (!token) {
      return NextResponse.json(
        { ok: false, error: "Missing token" },
        { status: 400 }
      );
    }

    const secret = process.env.NEXT_PUBLIC_RECAPTCHA_SECRET_KEY;
    if (!secret) {
      return NextResponse.json(
        { ok: false, error: "Server misconfiguration: missing secret key" },
        { status: 500 }
      );
    }

    const params = new URLSearchParams();
    params.append("secret", secret);
    params.append("response", token);

    const verifyResponse = await fetch(
      "https://www.google.com/recaptcha/api/siteverify",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params.toString(),
      }
    );

    if (!verifyResponse.ok) {
      return NextResponse.json(
        { ok: false, error: "Verification request failed" },
        { status: 502 }
      );
    }

    const data = (await verifyResponse.json()) as RecaptchaResponse;

    const isV3 = typeof data.score === "number";
    const isHuman = data.success === true && (!isV3 || (data.score ?? 0) >= 0.5);
    const actionMatches = !isV3 || !action || data.action === action;

    if (!isHuman || !actionMatches) {
      return NextResponse.json(
        {
          ok: false,
          error: "reCAPTCHA validation failed",
          details: {
            success: data.success,
            score: data.score,
            action: data.action,
            errorCodes: data["error-codes"],
          },
        },
        { status: 403 }
      );
    }

    return NextResponse.json({ ok: true, score: data.score, action: data.action });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: "Unexpected server error" },
      { status: 500 }
    );
  }
}


