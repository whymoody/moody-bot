function readStatus(result) {
  const item = Array.isArray(result) ? result[0] : result;
  const value = item?.status ?? item?.about;

  if (!value) return { about: "", setAt: null };
  if (typeof value === "string") return { about: value.trim(), setAt: null };

  const setAt = value.setAt ? new Date(value.setAt) : null;
  return { about: String(value.status ?? value.about ?? "").trim(), setAt };
}

async function fetchAbout(sock, targets) {
  const list = [...new Set([].concat(targets).filter(Boolean))];
  const attempts = [];

  if (typeof sock?.fetchStatus !== "function") {
    console.log("[whatsapp] fetchStatus no disponible | targets:", list);
    return { about: "", setAt: null };
  }

  for (const target of list) {
    try {
      const result = await sock.fetchStatus(target);
      const { about, setAt } = readStatus(result);

      if (about) return { about, setAt };

      attempts.push({ target, result });
    } catch (error) {
      attempts.push({ target, error: error.message });
    }
  }

  console.log("[whatsapp] sin about |", JSON.stringify({ list, attempts }));

  return { about: "", setAt: null };
}

const TEXT_STATUS_QUERY_ID = "9152604461510864";
const TEXT_STATUS_PATH = "xwa2_update_text_status";
const TEXT_STATUS_DURATION_SECONDS = 86400;

function buildTextStatusQuery(sock, text) {
  return {
    tag: "iq",
    attrs: {
      id: sock.generateMessageTag(),
      type: "get",
      to: "s.whatsapp.net",
      xmlns: "w:mex",
    },
    content: [
      {
        tag: "query",
        attrs: { query_id: TEXT_STATUS_QUERY_ID },
        content: Buffer.from(
          JSON.stringify({
            variables: {
              input: {
                text,
                ephemeral_duration_sec: TEXT_STATUS_DURATION_SECONDS,
              },
            },
          }),
          "utf-8",
        ),
      },
    ],
  };
}

function parseTextStatusResponse(result) {
  const resultNode = Array.isArray(result?.content)
    ? result.content.find((node) => node?.tag === "result")
    : null;

  if (!resultNode?.content) {
    throw new Error("WhatsApp no devolvió resultado para el About.");
  }

  const raw = Buffer.isBuffer(resultNode.content)
    ? resultNode.content.toString("utf-8")
    : String(resultNode.content);
  const payload = JSON.parse(raw);

  if (Array.isArray(payload?.errors) && payload.errors.length > 0) {
    throw new Error(
      payload.errors.map((error) => error.message || "Error de WhatsApp").join(", "),
    );
  }

  const data = payload?.data?.[TEXT_STATUS_PATH];
  if (!data) {
    throw new Error("WhatsApp no confirmó la actualización del About.");
  }

  return data;
}

async function updateAbout(sock, status) {
  const text = String(status || "").trim();
  if (!text) throw new Error("El About no puede estar vacío.");

  let mexAttempted = false;
  let mexError = null;
  if (typeof sock?.query === "function" && typeof sock?.generateMessageTag === "function") {
    mexAttempted = true;
    try {
      const result = await sock.query(buildTextStatusQuery(sock, text));
      parseTextStatusResponse(result);
    } catch (error) {
      mexError = error;
      console.warn("[whatsapp] About moderno (MEX) falló:", error.message);
    }
  }

  let legacyError = null;
  if (typeof sock?.updateProfileStatus === "function") {
    try {
      await sock.updateProfileStatus(text);
    } catch (error) {
      legacyError = error;
      console.warn("[whatsapp] About legacy falló:", error.message);
    }
  } else {
    legacyError = new Error("La conexión no expone updateProfileStatus.");
  }

  if (mexError && legacyError) {
    throw new Error(`MEX: ${mexError.message} | Legacy: ${legacyError.message}`);
  }

  return { viaMex: mexAttempted && !mexError, viaLegacy: !legacyError };
}

module.exports = { fetchAbout, readStatus, updateAbout };
