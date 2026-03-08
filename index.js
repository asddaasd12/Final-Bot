require('dotenv').config();
const { Client, GatewayIntentBits, Collection, Events, ChannelType, PermissionsBitField } = require('discord.js');
const fs = require('fs');
const path = require('path');
const db = require('./utils/db');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildModeration
    ]
});

// Global Error Handling to prevent crashes
client.on('error', error => console.error('[CLIENT ERROR]', error));
client.on('shardError', error => console.error('[SHARD ERROR]', error));
client.on('warn', info => console.warn('[WARN]', info));
process.on('unhandledRejection', error => console.error('[UNHANDLED REJECTION]', error));

// Set global client for v2Utils
const V2 = require('./utils/v2Utils');
V2._lastClient = client;

// Initialize Antinuke Monitor
const AntinukeMonitor = require('./utils/antinukeMonitor');
const monitor = new AntinukeMonitor(client);
monitor.init();

// Configure multiple prefixes as requested
const prefixes = ['!', '?'];

client.commands = new Collection();
const foldersPath = path.join(__dirname, 'commands');
const commandFolders = fs.readdirSync(foldersPath);

for (const folder of commandFolders) {
    const commandsPath = path.join(foldersPath, folder);
    const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));
    for (const file of commandFiles) {
        const filePath = path.join(commandsPath, file);
        const command = require(filePath);
        if (command.name && command.execute) {
            client.commands.set(command.name, command);
            if (command.aliases && Array.isArray(command.aliases)) {
                command.aliases.forEach(alias => client.commands.set(alias, command));
            }
            console.log(`Loaded command: ${command.name}`);
        }
    }
}

client.once(Events.ClientReady, () => {
    console.log(`Logged in as ${client.user.tag}`);
    console.log(`Prefixes: ${prefixes.join(', ')}`);

    // Set Bot Activity
    client.user.setPresence({
        activities: [{ name: '?Help | !Help' }],
        status: 'online',
    });
});

// Verification Interaction Handler
const VerificationHandler = require('./utils/verificationHandler');
client.on(Events.InteractionCreate, async interaction => {
    if (interaction.isButton()) {
        await VerificationHandler.handleInteraction(interaction);
    }
});

// Voice & TVC Enforcement
client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
    const vbanList = db.get('vbanList') || [];
    const tvcGeneratorId = db.get('tvcGeneratorId');
    const tvcActiveChannels = db.get('tvcActiveChannels') || [];

    // 1. Voice Ban Enforcement
    if (newState.channelId && vbanList.includes(newState.id)) {
        try {
            return await newState.setChannel(null, "[SYSTEM] Voice Exclusion Enforcement.");
        } catch (e) { }
    }

    // 2. TVC Generator
    if (newState.channelId === tvcGeneratorId) {
        try {
            const member = newState.member;
            const channelName = `│ ${member.user.username}'s HQ`;

            const tempChannel = await newState.guild.channels.create({
                name: channelName,
                type: ChannelType.GuildVoice,
                parent: newState.channel.parentId,
                permissionOverwrites: [
                    {
                        id: member.id,
                        allow: [PermissionsBitField.Flags.ManageChannels, PermissionsBitField.Flags.MoveMembers]
                    }
                ],
                reason: "[SYSTEM] Dynamic Voice Sector Generated."
            });

            await member.voice.setChannel(tempChannel);

            tvcActiveChannels.push(tempChannel.id);
            db.set('tvcActiveChannels', tvcActiveChannels);
        } catch (e) {
            console.error('[TVC ERROR]', e);
        }
    }

    // 3. TVC Cleanup
    if (oldState.channelId && tvcActiveChannels.includes(oldState.channelId)) {
        const channel = oldState.channel;
        if (channel && channel.members.size === 0) {
            try {
                await channel.delete("[SYSTEM] Dynamic Voice Sector Terminated (Empty).");
                const newList = tvcActiveChannels.filter(id => id !== oldState.channelId);
                db.set('tvcActiveChannels', newList);
            } catch (e) { }
        }
    }
});

client.on('messageCreate', async message => {
    // Ignore bots
    if (message.author.bot) return;

    // Determine prefix presence
    const prefix = prefixes.find(p => message.content.startsWith(p));
    let content = message.content;

    if (prefix) {
        content = message.content.slice(prefix.length);
    }

    const args = content.trim().split(/ +/);
    const commandName = args.shift().toLowerCase();

    // Verification check for prefix-less commands
    const command = client.commands.get(commandName);
    if (!command) return;

    try {
        console.log(`Executing command: ${commandName} requested by ${message.author.tag}`);
        await command.execute(message, args, client);
    } catch (error) {
        console.error(`Error executing ${commandName}:`, error);
        // Silently fail if message was deleted (avoids unknown message error)
        if (error.code === 50035 || error.code === 10008) return;

        try {
            await message.reply('❌ There was an error while executing this command!');
        } catch (e) { }
    }
});

client.login(process.env.TOKEN);
