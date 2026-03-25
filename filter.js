function getLoginUrl(r) {
    return process.env.SOLACE_TOPIC_LOGIN_URL || "";
}

function getCourseUrl(r) {
    return process.env.SOLACE_TOPIC_COURSE_URL || "";
}

function getTaskUrl(r) {
    return process.env.SOLACE_TOPIC_TASK_URL || "";
}

function resolveSolacePath(body) {
    const rootType = body?.type;
    const rootAction = body?.action;
    const dataEvents = Array.isArray(body?.data) ? body.data : [];
    
    const esLogin = rootType === "SessionEvent" && rootAction === "LoggedIn";
    const esAccesoCurso = rootType === "ViewEvent" && rootAction === "Viewed";
    const esEntregaTarea = dataEvents.some(
        (event) => event?.type === "AssignableEvent" && event?.action === "Completed"
    );

    if (esLogin) return "/solace/login";
    if (esAccesoCurso) return "/solace/course";
    if (esEntregaTarea) return "/solace/task";
    
    return undefined;
}

function handler(r) {
    const bodyText = r.requestText;
    
    if (!bodyText || bodyText.length === 0) {
        r.return(400, JSON.stringify({ message: "Payload vacío" }));
        return;
    }

    let body;
    try {
        body = JSON.parse(bodyText);
    } catch (e) {
        r.return(400, JSON.stringify({ message: "JSON inválido" }));
        return;
    }

    const rootType = body?.type;
    const rootAction = body?.action;
    const dataEvent = Array.isArray(body?.data) ? body.data[0] : undefined;
    const dataType = dataEvent?.type;
    const dataAction = dataEvent?.action;

    const esLogin = rootType === "SessionEvent" && rootAction === "LoggedIn";
    const esAccesoCurso = rootType === "ViewEvent" && rootAction === "Viewed";
    const esEntregaTarea = dataType === "AssignableEvent" && dataAction === "Completed";
    const permitido = esLogin || esAccesoCurso || esEntregaTarea;

    if (!permitido) {
        r.return(204);
        return;
    }

    const path = resolveSolacePath(body);

    if (!path) {
        r.return(204);
        return;
    }

    r.subrequest("/backend", {
        method: 'POST',
        body: bodyText,
        headers: {
            "Content-Type": "application/json"
        }
    }, function(reply) {
        r.return(reply.status, reply.responseText);
    });
}

export default { handler, getLoginUrl, getCourseUrl, getTaskUrl };
