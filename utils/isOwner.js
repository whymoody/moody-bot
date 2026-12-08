const { owner: OWNERS = [] } = require("./config.json");
const { isOwnerMatch, resolveCandidates } = require("./ownerIdentity");

async function isOwner(m, sock) {
    const candidates = await resolveCandidates(m, sock);
    return isOwnerMatch(candidates, OWNERS);
}

module.exports = { isOwner };
