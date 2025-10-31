module.exports = function (RED) {
    function CaptureNode(config) {
        RED.nodes.createNode(this, config);
        const node = this;
        node.client = RED.nodes.getNode(config.client);
        node.config = {
            storage: config.storage,
            slice: +config.interval * Math.pow(60, Number(config.timeUnit)),
            duration: (config.captureMode || "trigger") === "trigger" ? 0 : +config.duration * Math.pow(60, Number(config.durationUnit)),
            enabled: config.startMode === "immediate" || !config.startMode, // Default to true if startMode is undefined
            saveMode: "image",
            keepLastImages: +config.keepLastImages || 0,
        };
        
        if (node.config.duration === 0 && (config.captureMode !== "trigger")) {
            node.config.duration = -1; // Set to -1 for indefinite duration if captureMode is "interval"
        }


        node.on("input", function (msg) {
            if (msg.hasOwnProperty("enabled")) {
                node.client.request(node.id, "enabled", msg.enabled);
            }
            if (msg.payload === "capture") {
                node.client.request(node.id, "capture", true);
            }
        });

        node.message = function (msg) {
            // Debug: Log all messages received
            if (msg.payload) {
                node.log("Capture received: " + JSON.stringify(msg.payload));
            }

            // Check if this is an image_saved event
            // MA_MSG_TYPE_EVT = 1 (not 2!)
            if (msg.payload && msg.payload.type === 1 && msg.payload.name === "image_saved") {
                node.log("Image saved event detected, sending to output");
                // Send the image data to output
                node.send({ payload: msg.payload.data });
            }
            // Note: Other messages (errors, status) are handled by sscma.js
        };

        if (node.client) {
            node.client.register(node);
        }

        node.on("close", function (removed, done) {
            if (node.client) {
                node.client.deregister(node, done, removed);
                node.client = null;
            }
            done();
        });
    }

    RED.nodes.registerType("capture", CaptureNode);
};
