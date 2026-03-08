module.exports = {
    V2_BLUE: 0x3498db,
    V2_BLACK: 0x000000,
    BANNERS: {
        utility: 'https://images-ext-1.discordapp.net/external/vLzKx-T7gT6-K6-K-K6-K-K-K-K-K-K-K-K-K-K-K-K/https/i.imgur.com/example.png',
        fun: 'https://images-ext-1.discordapp.net/external/vLzKx-T7gT6-K6-K-K6-K-K-K-K-K-K-K-K-K-K-K-K/https/i.imgur.com/example.png'
    },
    ANTINUKE_CONFIG: {
        enabled: true,
        limits: {
            channel: 1,
            role: 1,
            member: 1,
            webhook: 1
        },
        timeWindow: 60000 // 60 seconds
    },
    VERIFICATION_CONFIG: {
        roleId: null,
        channelId: null
    }
};
