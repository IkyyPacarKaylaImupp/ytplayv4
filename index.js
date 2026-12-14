/*
Creator: t.me/FreeScrape
RestApis: api.ikyyxd.my.id

Note: Support Download Durasi Panjang Dengan Fast Ygy Jangan Lupa Join ( t.me/FreeScrape )
*/

const express = require('express');
const cors = require('cors');
const axios = require('axios');
const yts = require('yt-search');
const crypto = require('crypto');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;

// key bypass aes128cbc
const KEY = Buffer.from('C5D58EF67A7584E4A29F6C35BBC4EB12', 'hex');

function decryptPayload(b64) {
    try {
        const buf = Buffer.from(b64.replace(/\s/g, ''), 'base64');
        if (buf.length < 17) throw new Error('Payload terlalu pendek');
        const iv = buf.subarray(0, 16);
        const cipherText = buf.subarray(16);
        const decipher = crypto.createDecipheriv('aes-128-cbc', KEY, iv);
        const plain = Buffer.concat([decipher.update(cipherText), decipher.final()]);
        return JSON.parse(plain.toString('utf8'));
    } catch (e) {
        throw new Error(`Gagal mendekripsi payload SaveTube: ${e.message}`);
    }
}

async function getRandomCdn() {
    const res = await axios.get('https://media.savetube.vip/api/random-cdn', { timeout: 90000 });
    if (!res.data?.cdn) throw new Error('CDN tidak ditemukan dari SaveTube');
    return res.data.cdn;
}

async function fetchSaveTubeInfo(url) {
    const cdn = await getRandomCdn();
    const res = await axios.post(`https://${cdn}/v2/info`,
        { url },
        { headers: { 'Content-Type': 'application/json' }, timeout: 90000 }
    );

    if (!res.data?.status) throw new Error(res.data?.message || 'Gagal ambil info video');
    return decryptPayload(res.data.data);
}

async function requestSaveTubeDownload(key, quality = '128') {
    const cdn = await getRandomCdn();
    const res = await axios.post(`https://${cdn}/download`,
        { downloadType: 'audio', quality, key },
        { headers: { 'Content-Type': 'application/json' }, timeout: 90000 }
    );

    if (!res.data?.status || !res.data.data?.downloadUrl) {
        throw new Error(res.data?.message || 'Gagal mendapatkan link download');
    }
    return res.data.data.downloadUrl;
}

function isYoutubeUrl(string) {
    const p = /^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be|music\.youtube\.com)\/.+$/;
    return p.test(string);
}

function extractVideoId(url) {
    const match = url.match(/(?:v=|youtu\.be\/|shorts\/)([a-zA-Z0-9_-]{11})/);
    return match ? match[1] : null;
}

app.get('/', (req, res) => {
    res.json({
        status: true,
        creator: "t.me/IkyyExecutive",
        message: "API jalan. Pakai /search/ytplayv4?q=judul lagu / url youtube atau /download/tiktok?url=link"
    });
});

app.get('/search/ytplayv4', async (req, res) => {
    const q = req.query.q;
    if (!q) {
        return res.json({
            status: false,
            creator: "t.me/IkyyExecutive",
            message: "Parameter query/url wajib diisi. Penggunaan: /search/ytplayv4?q=url"
        });
    }

    try {
        let targetUrl = "";
        let searchMode = "url";

        if (isYoutubeUrl(q)) {
            targetUrl = q;
            searchMode = "url";
        } else {
            const searchResult = await yts(q);
            const firstVideo = searchResult.videos[0];

            if (!firstVideo) {
                return res.json({
                    status: false,
                    creator: "t.me/IkyyExecutive",
                    message: "Video tidak ditemukan di YouTube."
                });
            }

            targetUrl = firstVideo.url;
            searchMode = "search";
        }

        const info = await fetchSaveTubeInfo(targetUrl);
        const downloadUrl = await requestSaveTubeDownload(info.key, '128');
        const videoId = extractVideoId(targetUrl) || 'default';
        const thumb = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

        const finalResponse = {
            status: true,
            creator: "t.me/IkyyExecutive",
            result: {
                title: info.title || q,
                id: videoId,
                source: targetUrl,
                thumbnail: thumb,
                duration: null,
                audio: {
                    type: "mp3",
                    url: downloadUrl
                },
                mode: searchMode
            }
        };

        return res.json(finalResponse);
    } catch (error) {
        return res.json({
            status: false,
            creator: "t.me/IkyyExecutive",
            message: "Terjadi kesalahan saat memproses permintaan.",
            error: error.message
        });
    }
});

// Path baru untuk TikTok Downloader via TikWM
app.get('/download/tiktok', async (req, res) => {
    const url = req.query.url;
    
    if (!url) {
        return res.json({
            status: false,
            creator: "t.me/IkyyExecutive",
            message: "Parameter url wajib diisi. Penggunaan: /download/tiktok?url=https://vt.tiktok.com/xxx"
        });
    }

    try {
        // Langsung panggil API TikWM
        const tikwmRes = await axios.get('https://tikwm.com/api/', {
            params: { url },
            timeout: 30000,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
        });

        // Langsung forward response dari TikWM tanpa parse ulang
        // TikWM biasanya mengembalikan format { code: 0, msg: "success", data: {...} }
        return res.json(tikwmRes.data);
        
    } catch (error) {
        return res.json({
            status: false,
            creator: "t.me/IkyyExecutive",
            message: "Gagal mengambil data dari TikTok.",
            error: error.response?.data || error.message
        });
    }
});

// Buat Vercel: jangan listen kalau di import sebagai serverless
// Buat local: tetap bisa node index.js
if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Server jalan di port ${PORT}`);
        console.log(`Test YT: http://localhost:${PORT}/search/ytplayv4?q=neon`);
        console.log(`Test TT: http://localhost:${PORT}/download/tiktok?url=https://vt.tiktok.com/ZSQHsJHHf/`);
    });
}

module.exports = app;
