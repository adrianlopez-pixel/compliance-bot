require("dotenv").config();
const { App } = require("@slack/bolt");
const compliance = require("./compliance-cards.json");

const app = new App({
  token: process.env.SLACK_BOT_TOKEN,
  appToken: process.env.SLACK_APP_TOKEN,
  socketMode: true,
});

// Extracts the client name from the channel name
// Expected format: [client-name]-[user-name]-ai-automation
function extractClientName(channelName) {
  const parts = channelName.split("-");
  // Client is the first part before the first dash
  return parts[0].toLowerCase();
}

// Builds the compliance message using Block Kit
function buildComplianceMessage(clientKey, channelName) {
  const card = compliance[clientKey];

  if (!card) {
    return {
      blocks: [
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: `⚠️ *No compliance card found* for client \`${clientKey}\`.\nCheck the channel name or add the card to \`compliance-cards.json\`.`,
          },
        },
      ],
    };
  }

  // Build requirements as bullet points
  const requirementsList = card.requirements
    .map((r) => `• ${r}`)
    .join("\n");

  const blocks = [
    {
      type: "header",
      text: {
        type: "plain_text",
        text: `🔒 Compliance Card — ${card.displayName}`,
        emoji: true,
      },
    },
    {
      type: "section",
      fields: [
        {
          type: "mrkdwn",
          text: `*Client:*\n${card.displayName}`,
        },
        {
          type: "mrkdwn",
          text: `*Risk Level:*\n${card.riskLevel}`,
        },
        {
          type: "mrkdwn",
          text: `*Industry:*\n${card.industry}`,
        },
        {
          type: "mrkdwn",
          text: `*Channel:*\n#${channelName}`,
        },
      ],
    },
    {
      type: "divider",
    },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*📋 Compliance Requirements:*\n${requirementsList}`,
      },
    },
  ];

  // Add special notes if present
  if (card.notes) {
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*⚠️ Special Notes:*\n${card.notes}`,
      },
    });
  }

  // Add compliance contact if present
  if (card.complianceContact) {
    blocks.push({
      type: "context",
      elements: [
        {
          type: "mrkdwn",
          text: `📧 Compliance contact: *${card.complianceContact}*`,
        },
      ],
    });
  }

  blocks.push({
    type: "context",
    elements: [
      {
        type: "mrkdwn",
        text: `_This message was automatically generated when the channel was created._`,
      },
    ],
  });

  return { blocks };
}

// Listen for the channel_created event
app.event("channel_created", async ({ event, client, logger }) => {
  const channelName = event.channel.name;
  const channelId = event.channel.id;

  logger.info(`Channel created: ${channelName} (${channelId})`);

  const clientKey = extractClientName(channelName);
  logger.info(`Client detected: ${clientKey}`);

  try {
    // Bot must join the channel before it can post
    await client.conversations.join({ channel: channelId });

    const message = buildComplianceMessage(clientKey, channelName);

    await client.chat.postMessage({
      channel: channelId,
      ...message,
      text: `Compliance Card for ${clientKey}`, // fallback for notifications
    });

    logger.info(`Compliance card sent to channel ${channelName}`);
  } catch (error) {
    logger.error(`Error sending compliance card: ${error.message}`);
  }
});

// Start the bot
(async () => {
  await app.start();
  console.log("✅ Compliance Bot running in Socket Mode");
})();
