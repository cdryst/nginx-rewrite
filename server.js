const fastify = require('fastify')({ logger: true });

function toBasicAuth(username, password) {
  return "Basic " + Buffer.from(`${username}:${password}`).toString('base64');
}

function resolveSolaceUrl(body, env) {
  const rootType = body?.type;
  const rootAction = body?.action;
  const dataEvents = Array.isArray(body?.data) ? body.data : [];

  const esLogin = rootType === "SessionEvent" && rootAction === "LoggedIn";
  const esAccesoCurso = rootType === "ViewEvent" && rootAction === "Viewed";
  const esEntregaTarea = dataEvents.some(
    (event) => event?.type === "AssignableEvent" && event?.action === "Completed"
  );

  if (esLogin) return env.SOLACE_TOPIC_LOGIN_URL;
  if (esAccesoCurso) return env.SOLACE_TOPIC_COURSE_URL;
  if (esEntregaTarea) return env.SOLACE_TOPIC_TASK_URL;

  return undefined;
}

function filterEvent(body) {
  const rootType = body?.type;
  const rootAction = body?.action;
  const dataEvent = Array.isArray(body?.data) ? body.data[0] : undefined;
  const dataType = dataEvent?.type;
  const dataAction = dataEvent?.action;

  const esLogin = rootType === "SessionEvent" && rootAction === "LoggedIn";
  const esAccesoCurso = rootType === "ViewEvent" && rootAction === "Viewed";
  const esEntregaTarea = dataType === "AssignableEvent" && dataAction === "Completed";

  return esLogin || esAccesoCurso || esEntregaTarea;
}

fastify.addContentTypeParser('application/json', { parseAs: 'buffer' }, function (request, body, done) {
  try {
    done(null, JSON.parse(body.toString()));
  } catch (err) {
    done(err);
  }
});

fastify.all('/backend', async (request, reply) => {
  try {
    const body = request.body;

    const permitido = filterEvent(body);
    if (!permitido) {
      return reply.code(204).send();
    }

    const url = resolveSolaceUrl(body, process.env);
    const username = process.env.SOLACE_USERNAME;
    const password = process.env.SOLACE_PASSWORD;
    const deliveryMode = (process.env.SOLACE_DELIVERY_MODE || "direct").trim().toLowerCase();

    if (!url || !username || !password) {
      return reply.code(500).send({
        message: "Faltan variables de entorno de Solace",
        urlExists: !!url,
        usernameExists: !!username,
        passwordExists: !!password
      });
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain',
        'Solace-Delivery-Mode': deliveryMode,
        'Authorization': toBasicAuth(username, password)
      },
      body: JSON.stringify(body)
    });

    const responseText = await response.text();
    return reply.code(response.status).send(responseText);

  } catch (error) {
    console.error("Error:", error);
    return reply.code(500).send({ message: "Error interno", error: String(error) });
  }
});

const start = async () => {
  try {
    await fastify.listen({ port: 3000, host: '0.0.0.0' });
    console.log('Backend corriendo en puerto 3000');
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();