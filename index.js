import 'dotenv/config'

import { createCanvas, loadImage } from 'canvas'

import http from "http"
import express from "express"

const app = express();
const server = http.createServer(app)
import { Server } from "socket.io"
import crypto from "crypto"

import Database from "better-sqlite3";

import bcrypt from "bcrypt"

import fs from "fs"
import path from "path"

import stringSimilarity from "string-similarity"

let treeSubmissionWebhook = process.env.WEBHOOK

let db = new Database(path.resolve("./data/database.sqlite"), {
    verbose: console.log
});

import profanity, { AllProfanity, brazilianBadWords, englishBadWords, frenchBadWords, germanBadWords, spanishBadWords } from "allprofanity";
profanity.loadLanguage("brazilian")
profanity.loadLanguage("french")
profanity.loadLanguage("german")
profanity.loadLanguage("spanish")

import {
    RegExpMatcher, TextCensor, englishDataset, englishRecommendedTransformers,
    resolveConfusablesTransformer, resolveLeetSpeakTransformer, skipNonAlphabeticTransformer, collapseDuplicatesTransformer,
    assignIncrementingIds
} from 'obscenity';

const otransformer = resolveLeetSpeakTransformer();
const matcher = new RegExpMatcher({
    ...englishDataset.build(),
    ...englishRecommendedTransformers,
    blacklistMatcherTransformers: [otransformer]
});

const HTTPStatus = {
    //2XX
    ok: 200,
    created: 201,
    no_content: 204,
    //4XX
    bad_request: 400,
    unauthorised: 401,
    forbidden: 403,
    notfound: 404,
    GONE: 410,
    teapot: 418,
    //5XX
    internal_server_error: 500,
}

/*
CREATE TABLE "users" (
    "user_id"	INTEGER NOT NULL DEFAULT 0,
    "username"	TEXT NOT NULL DEFAULT 'User',
    "password"	TEXT NOT NULL,
    "salt"	TEXT NOT NULL,
    "joined"	BLOB DEFAULT 0,
    "lastOnline"	INTEGER DEFAULT 0,
    "icon"	TEXT DEFAULT 'user',
    "badges"	TEXT DEFAULT '[]',
    "badgeColor"	TEXT DEFAULT '#000000',
    "trophies"	TEXT DEFAULT '[]',
    "critters"	TEXT DEFAULT '[''cat'']',
    "token"	TEXT,
    "critter_selected"	TEXT DEFAULT 'cat',
    "exclusive_icons"	TEXT DEFAULT '[]',
    PRIMARY KEY("user_id")
);
*/

let articles = []
let reactions = {}
let critters = {};
let badges = {};
let icons = {};
let trophies = {};
let banners = {};
let seasonal = [];
let XMAS_DECO = []
let items = {}

let APIURL = ``

import validator from "express-validator";
import { json } from "body-parser";

let sprites = []
let announcements = []
let annInc = 0

const io = new Server(server, {
    cors: {
        origin: "*"
    }
})

// verity stuff

function validateUsername(username) {
    if (username.length < USERNAME_LENGTH_MIN) return "Please enter in a username that is longer than 2 characters!";
    if (username.length > USERNAME_LENGTH_MAX) return "Please enter in a username that is less than than 20 characters!";
    if (!/^[a-zA-Z0-9]+$/.test(username)) return "Usernames cannot contain any special characters! They can only contain letters and numbers.";
    if (profanityCheckv2(username)) return "Profanity is not allowed in usernames!";
    if (["login", "register"].includes(username.toLowerCase().trim())) return "illegal";
    return null;
}

function verifyToken(token) {
    return new Promise((resolve, reject) => {
        const userData = db.prepare('SELECT user_id, username, joined, lastOnline, icon, badges, badgeColor, trophies, critters, critter_selected, exclusive_icons, banner_selected, banners, candies, baubles, submitted_tree, items, buttonnum FROM users WHERE token = ?').get(token);
        if (!userData) return reject("Invalid token");
        resolve(userData);
    })
}

let leetDict = {

}

let Alphabet = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m", "n", "o", "p", "q", "r", "s", "t", "u", "v", "w", "x", "y", "z"]
let AlphabeticisedProfanity = {}

Alphabet.forEach(letter => {
    AlphabeticisedProfanity[letter] = []
})

function addToAlphabeticisedProfanity(word) {
    if (word.toLowerCase().charAt(0) in AlphabeticisedProfanity) {
        if (AlphabeticisedProfanity[word.toLowerCase().charAt(0)].includes(word.toLowerCase())) return;
        AlphabeticisedProfanity[word.toLowerCase().charAt(0)].push(word.toLowerCase())
    } else {
        AlphabeticisedProfanity[word.toLowerCase().charAt(0)] = [word.toLowerCase()]
    }
}

brazilianBadWords.forEach(word => {
    addToAlphabeticisedProfanity(word)
})
englishBadWords.forEach(word => {
    addToAlphabeticisedProfanity(word)
})
frenchBadWords.forEach(word => {
    addToAlphabeticisedProfanity(word)
})
germanBadWords.forEach(word => {
    addToAlphabeticisedProfanity(word)
})
spanishBadWords.forEach(word => {
    addToAlphabeticisedProfanity(word)
})

fs.readFile("profanity_en-us.csv", "utf-8", (err, data) => {
    let split = data.split(/\r?\n|\r|\n/g);
    profanity.loadCustomDictionary("import", split)
    split.forEach(word => {
        addToAlphabeticisedProfanity(word)
    })
})

const similarityTripThreshold = 0.86
function profanityCheckv2(string) {

    let trimmed = string.trim().replace(/[^a-zA-Z1-9]/g, "").toLowerCase()
    let useLastResort = true

    // allprofanity pass
    let allcheck = profanity.detect(string)
    let allcheckTrim = profanity.detect(trimmed)
    if (allcheck.hasProfanity || allcheckTrim.hasProfanity) return "Allprofanity";

    // obscenity pass
    let obscenitycheck = matcher.hasMatch(string)
    let obscenitycheckTrim = matcher.hasMatch(trimmed)
    if (obscenitycheck || obscenitycheckTrim) return "Obscenity";

    if (!useLastResort) return;

    // last resort pass
    let resort_trip = false
    let breakI = false
    for (let i = 0; i < trimmed.length; i++) {
        if (breakI) break;
        const chr = trimmed[i];
        let getAlphabeticised = AlphabeticisedProfanity[chr]
        let building = chr
        let breakJ = false
        for (let j = i + 1; j < trimmed.length; j++) {
            if (breakJ) break;
            if (j > trimmed.length - 1) return;
            const lookahead = trimmed[j];
            building = `${building}${lookahead}`
            if (getAlphabeticised.length >= 1) {
                let getBest = stringSimilarity.findBestMatch(building, getAlphabeticised)
                if (getBest.bestMatch.rating >= similarityTripThreshold) {
                    resort_trip = true
                    breakJ = true
                    breakI = true
                    break;
                }
            }

        }

    }
    if (resort_trip) return "Last Resort";
    return false;
}


let threshold = 2628000000 // 1 month
function userEligibility(userData) {
    if (userData.badges.includes("verified")) return true;
    if (Date.now() - userData.joined >= threshold) return true;
    return false
}
const adminTier = {
    ADMIN: 1,
    MODERATOR: 2,
}
function isAuthorised(userData) {
    if (userData.badges.includes("admin")) return adminTier.ADMIN;
    if (userData.badges.includes("moderator")) return adminTier.MODERATOR;
    return false
}

function clamp(value, min, max) {
    if (value <= min) return min;
    if (value >= max) return max;
    return value;
}

app.set('trust proxy', 1);
import cors from "cors"
app.use(cors({
    origin: true
}))
app.use(express.urlencoded({
    extended: false,
    limit: '50mb'
}));
app.use(
    express.json({
        limit: '50mb',
        verify: (_, res, buf, __) => {
            try {
                JSON.parse(buf);
            } catch (e) {
                res.status(403).send("no.");
                throw Error('invalid JSON');
            }
        }
    })
)

app.use((req, res, next) => {
    if (!req.headers['authorization']) return next();
    verifyToken(req.headers['authorization']).then(user => {
        req.user = user;
        next();
    }).catch(err => {
        console.error(err);
        res.sendStatus(401);
    })
})
app.post('/verify', (req, res) => {
    if (!req.headers['authorization']) return res.sendStatus(401);
    if (req.user) return res.sendStatus(200);
    res.sendStatus(401);
})

function makeID(length) {
    let result = '';
    let chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    for (let i = 0; i < length; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    let dateNow = Date.now().toString();

    let finalfinal = dateNow.slice(Math.ceil(dateNow.length / 2)) + result + dateNow.slice(0, Math.ceil(dateNow.length / 2)) + Math.random().toString();
    let splitFinal = finalfinal.split("");
    for (let i = 0; i < finalfinal.length; i++) {
        let chr = splitFinal[i];
        if (!isNaN(parseInt(chr))) {
            splitFinal[i] = chars[parseInt(chr)]
        }
    }

    return splitFinal.join("") + "DONOTSHARE"
}
function createToken(user_id, res) {
    const token = makeID(32);
    db.prepare('UPDATE users SET token = ? WHERE user_id = ?').run(token, user_id);
    return res.json({ user_id, token });
}

const USERNAME_LENGTH_MIN = 3;
const USERNAME_LENGTH_MAX = 20;
const PASSWORD_LENGTH_MIN = 6;
const PASSWORD_LENGTH_MAX = 512;

app.post('/auth', (req, res) => {
    if (req.user) return res.sendStatus(204);
    const { username, password } = req.body;
    if ([username, password].includes(undefined)) return res.status(406).send('Missing username or password');
    const userData = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
    if (!userData) return res.status(404).send('Invalid username or password');
    return bcrypt.compare(`${userData.salt}.${password}`, userData.password, function (err, result) {
        if (err) return res.status(500).send('An error occurred while comparing the password');
        if (!result) return res.status(401).send('Invalid username or password');

        return createToken(userData.user_id, res);
    });
})
app.post('/register', (req, res) => {
    if (req.user) return res.sendStatus(204);
    const { username, password } = req.body;
    if ([username, password].includes(undefined)) return res.status(406).send('Missing username and/or password');
    let userNameRes = validateUsername(username);
    if (userNameRes != null) return res.status(406).send(userNameRes);
    if (password.length < PASSWORD_LENGTH_MIN) return res.status(406).send("Please enter in a password that is longer than 6 characters!");
    if (password.length > PASSWORD_LENGTH_MAX) return res.status(406).send("calm down");
    const userData = db.prepare('SELECT count(*) FROM users WHERE username = ?').pluck().get(username);
    if (userData) return res.status(409).send('Someone with that username already exists!');
    const userSalt = crypto.randomBytes(32);
    return bcrypt.hash(`${userSalt.toString('hex')}.${password}`, 10, function (err, hash) {
        if (err) return res.status(500).send("An error occured while trying to hash the password.");
        const timestamp = Date.now()
        db.prepare('INSERT INTO users (username, salt, password, joined, lastOnline) VALUES (?, ?, ?, ?, ?)')
            .run(username, userSalt.toString('hex'), hash, timestamp, timestamp);
        const newUserData = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
        if (!newUserData) return res.status(500).send("An error occured while trying to get the user after creating it.");
        console.log(`new user registered: ${username}`);
        return createToken(newUserData.user_id, res);
    })
})
app.post("/settings/username", validator.body('username').notEmpty().isString(), (req, res) => {
    if (!req.user) return res.sendStatus(401);
    const result = validator.validationResult(req);
    if (!result.isEmpty()) return res.status(400).json({ errors: result.array() })
    const { username } = req.body;
    let userNameRes = validateUsername(username);
    if (userNameRes != null) return res.status(406).send(userNameRes);
    const userExists = db.prepare('SELECT count(*) FROM users WHERE username = ?').pluck().get(username);
    if (userExists) return res.status(409).send('Someone with that username already exists!');
    db.prepare('UPDATE users SET username = ? WHERE user_id = ?').run(username, req.user.user_id);
    return res.sendStatus(200);
})
app.post("/settings/password", validator.body('password').notEmpty().isString(), (req, res) => {
    if (!req.user) return res.sendStatus(401);
    const result = validator.validationResult(req);
    if (!result.isEmpty()) return res.status(400).json({ errors: result.array() })
    const { password } = req.body;
    if (password.length < 8) return res.status(406).send("Please enter in a password that is longer than 8 characters!");
    if (password.length > 1024) return res.status(406).send("calm down");
    const userData = db.prepare('SELECT salt FROM users WHERE user_id = ?').get(req.user.user_id);
    if (!userData) return res.sendStatus(403);
    return bcrypt.hash(`${userData.salt}.${password}`, 10, function (err, hash) {
        if (err) return res.status(500).send("An error occured while trying to hash the password.");
        db.prepare('UPDATE users SET password = ? WHERE user_id = ?').run(hash, req.user.user_id);
        res.sendStatus(200);
    })
})
app.post("/settings/icon", validator.body('icon').notEmpty().isString(), async (req, res) => {
    if (!req.user) return res.sendStatus(401);
    const result = validator.validationResult(req);
    if (!result.isEmpty()) return res.status(400).json({ errors: result.array() })
    const { icon } = req.body;
    let realIcon = icons[icon];
    if (realIcon) {
        let exclusive = [];
        try {
            exclusive = JSON.parse(req.user.exclusive_icons);
        } catch (_) { }
        if (!realIcon.default && !exclusive.includes(icon)) {
            return res.status(400).send("YOU THINK YOU HAVE THE RIGHT TO USE SUCH GLORY AS THIS!?!?! KNOW YOUR PLACE PEASANT!!!")
        }
        db.prepare('UPDATE users SET icon = ? WHERE user_id = ?').run(icon, req.user.user_id);
        res.sendStatus(200);
    } else {
        res.status(400).send("i am a fat CAR!")
    }
})
app.post("/settings/colour", validator.body('colour').notEmpty().isString(), async (req, res) => {
    if (!req.user) return res.sendStatus(401);
    const result = validator.validationResult(req);
    if (!result.isEmpty()) return res.status(400).json({ errors: result.array() })
    const { colour } = req.body;

    const hexColor = /^#[A-Fa-f0-9]{6}$/;
    if (!hexColor.test(colour) && colour != "IMAGE") return res.status(400).send("BAD COLOUR!");
    db.prepare('UPDATE users SET badgeColor = ? WHERE user_id = ?').run(colour, req.user.user_id);
    db.prepare('UPDATE users SET banner_selected = ? WHERE user_id = ?').run(``, req.user.user_id);
    res.sendStatus(200);
})
app.post("/settings/banner", validator.body('banner').notEmpty().isString(), async (req, res) => {
    if (!req.user) return res.sendStatus(401);
    const result = validator.validationResult(req);
    if (!result.isEmpty()) return res.status(400).json({ errors: result.array() })
    const { banner } = req.body;
    let realBanner = banners[banner];
    if (realBanner) {
        let banners = [];
        try {
            banners = JSON.parse(req.user.banners);
        } catch (_) { }
        if (!realBanner.default && !banners.includes(banner)) {
            return res.status(400).send("YOU THINK YOU HAVE THE RIGHT TO USE SUCH GLORY AS THIS!?!?! KNOW YOUR PLACE PEASANT!!!")
        }
        db.prepare("UPDATE users SET badgeColor = ? WHERE user_id = ?").run(``, req.user.user_id)
        db.prepare('UPDATE users SET banner_selected = ? WHERE user_id = ?').run(banner, req.user.user_id);
        res.sendStatus(200);
    } else {
        res.status(400).send("i am a fat CAR!")
    }
})

app.get("/myself", (req, res) => {
    if (!req.user) return res.sendStatus(401);
    return res.json(req.user)
})

app.get("/users/:username", (req, res) => {
    const userData = db.prepare('SELECT user_id, username, joined, lastOnline, icon, badges, badgeColor, trophies, critter_selected, candies, baubles, banner_selected, buttonnum FROM users WHERE username = ?').get(req.params.username);
    if (!userData) return res.sendStatus(404);
    return res.json(userData)
})
app.post("/users/:user/give", validator.body('key').notEmpty().isString(), validator.body('value').notEmpty().isString(), (req, res) => {
    if (!req.user) return res.sendStatus(401);
    let myUserBadges = req.user.badges;
    try {
        myUserBadges = JSON.parse(req.user.badges);
    } catch (e) {
        return res.status(500).send("what.")
    }
    if (!myUserBadges.includes("admin")) return res.sendStatus(403);
    const result = validator.validationResult(req);
    if (!result.isEmpty()) return res.status(400).json({ errors: result.array() })
    const userData = db.prepare('SELECT * FROM users WHERE user_id = ?').get(req.params.user);
    if (!userData) return res.sendStatus(404);
    const { key, value } = req.body;
    switch (key) {
        case "icon": {
            let realIcon = icons[value];
            if (!realIcon) return res.status(400).send("i am a fat CAR!");
            if (realIcon.default) return res.status(400).send("thats a default icon, silly!");
            let userIcons = userData.exclusive_icons;
            try {
                userIcons = JSON.parse(userData.exclusive_icons);
            } catch (e) {
                return res.status(500).send("please contact firee because the json didnt parse right, heres their json: " + userIcons)
            }
            if (userIcons.includes(value)) return res.status(400).send("they already own that icon!");
            userIcons.push(value);
            db.prepare('UPDATE users SET exclusive_icons = ? WHERE user_id = ?').run(JSON.stringify(userIcons), userData.user_id);
            res.sendStatus(200);
            break;
        }
        case "badge": {
            let realBadge = badges[value];
            if (!realBadge) return res.status(400).send("i am a fat CAR!");
            let userBadges = userData.badges;
            try {
                userBadges = JSON.parse(userData.badges);
            } catch (e) {
                return res.status(500).send("please contact firee because the json didnt parse right, heres their json: " + userBadges)
            }
            if (userBadges.includes(value)) return res.status(400).send("they already own that badge!");
            userBadges.push(value);
            db.prepare('UPDATE users SET badges = ? WHERE user_id = ?').run(JSON.stringify(userBadges), userData.user_id);
            res.sendStatus(200);
            break;
        }
        case "critter": {
            let realCritter = critters[value];
            if (!realCritter) return res.status(400).send("i am a fat CAR!");
            let userCritters = userData.critters;
            try {
                userCritters = JSON.parse(userData.critters);
            } catch (e) {
                return res.status(500).send("please contact firee because the json didnt parse right, heres their json: " + userCritters)
            }
            if (userCritters.includes(value)) return res.status(400).send("they already own that critter!");
            userCritters.push(value);
            db.prepare('UPDATE users SET critters = ? WHERE user_id = ?').run(JSON.stringify(userCritters), userData.user_id);
            res.sendStatus(200);
            break;
        }
        default:
            return res.status(400).send("Invalid key");
    }
})
app.post("/announcement", (req, res) => {
    if (!req.user) return res.sendStatus(401);
    let myUserBadges = req.user.badges;
    try {
        myUserBadges = JSON.parse(req.user.badges);
    } catch (e) {
        return res.status(500).send("what.")
    }
    try {
        const userData = req.user
        if (!isAuthorised(userData)) return res.sendStatus(401);
        if (!req.body.content) return res.status(500).send("where is the content");
        if (!req.body.duration) return res.status(500).send("where is the duration");
        if (matcher.hasMatch(req.body.content.trim())) return res.status(500).send("why are you using profanity");
        if (io) {
            annInc++
            let duration = req.body.duration
            if (isAuthorised(userData) == adminTier.MODERATOR) duration = clamp(duration, 1, 10)
            let announcementPacket = {
                id: annInc,
                author: userData.username,
                content: req.body.content,
                duration: req.body.duration * 1000,
                started: Date.now(),
            }
            announcements.push(announcementPacket)
            io.emit("announcement", announcementPacket)
            setTimeout(() => {
                announcements.splice(announcements.map(e => e.id).indexOf(announcementPacket.id), 1)
                console.log("cleaned")
            }, duration * 1000);
            return res.sendStatus(200)
        }
    } catch (e) {
        return res.status(500).send("what")
    }
})
app.post("/users/prune", (req, res) => {
    if (!req.user) return res.sendStatus(401);
    let myUserBadges = req.user.badges;
    try {
        myUserBadges = JSON.parse(req.user.badges);
    } catch (e) {
        return res.status(500).send("what.")
    }
    if (!myUserBadges.includes("admin")) return res.sendStatus(403);
    try {
        console.log(req.body)
        let getUserId = req.body.user_id
        if (!getUserId) return res.status(400).send("no user id")
        db.prepare("DELETE FROM users WHERE user_id = ?").run(getUserId)
        return res.sendStatus(200)
    } catch (e) {
        console.log(e)
        return res.status(400).send(e)
    }
})

app.post("/createpoll", (req, res) => {
    if (!req.user) return res.sendStatus(401);
    let myUserBadges = req.user.badges;
    try {
        myUserBadges = JSON.parse(req.user.badges);
    } catch (e) {
        return res.status(500).send("what.")
    }
    if (!myUserBadges.includes("admin")) return res.sendStatus(403);
    try {
        let votes = []
        req.body.options.forEach(option => {
            votes.push([])
        })
        db.prepare('INSERT INTO polls (title, desc, options, expiry, votes) VALUES (?, ?, ?, ?, ?)')
            .run(req.body.title, req.body.desc, JSON.stringify(req.body.options), req.body.expiry, JSON.stringify(votes));
        return res.sendStatus(200)
    } catch (e) {
        console.log(e)
        return res.status(400).send(e)
    }
})
app.post("/vote", (req, res) => {
    if (!req.user) return res.sendStatus(400);
    if (req.body.voting == undefined) return res.sendStatus(400);
    if (!req.body.pollid) return res.sendStatus(400);
    try {
        const userData = req.user
        let getPoll = db.prepare(`SELECT id, votes, expiry FROM polls WHERE id = ?`).get(req.body.pollid)
        if (!getPoll) return res.sendStatus(400);
        if (!userEligibility(userData)) return res.status(400).send("you are not eligibile to vote");
        if (getPoll.expiry <= Date.now()) return res.status(400).send("cant vote anymore bubster");
        getPoll.votes = JSON.parse(getPoll.votes)

        for (let i = 0; i < getPoll.votes.length; i++) {
            const optionVotes = getPoll.votes[i];
            if (optionVotes.includes(userData.user_id)) {
                getPoll.votes[i].splice(getPoll.votes[i].indexOf(userData.user_id), 1)
                console.log("removing")
            }
        }
        let numVoting = Number(req.body.voting)
        if (!Number.isInteger(numVoting) || numVoting < 0 || numVoting >= getPoll.votes.length) return res.status(400).send(`invalid option`);
        //pp fix
        getPoll.votes[numVoting].push(userData.user_id)
        db.prepare('UPDATE polls SET votes = ? WHERE id = ?').run(JSON.stringify(getPoll.votes), req.body.pollid);

        return res.sendStatus(200)
    } catch (e) {
        console.log(e)
        return res.status(400).send("somehow something went wrong when voting")
    }
})
app.get("/getpolls", (req, res) => {
    //let index = req.query.index || ""
    try {
        return res.json({ list: db.prepare(`SELECT id, title, desc, options, votes, expiry FROM polls ORDER BY id`).all() })
    } catch (e) {
        return res.status(400).send(`somehow something went wrong when grabbing polls`)
    }
})

app.post("/articles/reactions/:id", (req, res) => { // CHECK FOR OUTSIDE OF NEWS.JSON LATER
    if (!req.user) return res.sendStatus(401);
    let getId = req.params.id

    try {
        if (!getId) return res.status(400).send("provided an id");

        let getArticleReactions = db.prepare(`SELECT * FROM article_reactions WHERE article_id = ?`).get(getId)

        if (!getArticleReactions) {
            console.log(`doesnt exist`)
            db.prepare(`INSERT INTO article_reactions (article_id) VALUES (?)`).run(getId)
            getArticleReactions = db.prepare(`SELECT * FROM article_reactions WHERE article_id = ?`).get(getId)
        }

        if (!req.body.reaction) return res.status(400).send(`provide a reaction`);
        if (!(req.body.reaction in reactions)) return res.status(400).send(`provide a valid reaction`); // possible xss check

        let parseReactions = JSON.parse(getArticleReactions.reactions)

        Object.keys(parseReactions).map(key => {
            //console.log(key)
            let reactionArray = parseReactions[key]
            if (reactionArray.indexOf(req.user.user_id) >= 0) {
                parseReactions[key].splice(reactionArray.indexOf(req.user.user_id), 1)
            } else {
                return
            }
        })

        if (req.body.reaction in parseReactions) {
            parseReactions[req.body.reaction].push(req.user.user_id)
        } else {
            parseReactions[req.body.reaction] = [req.user.user_id]
        }

        db.prepare(`UPDATE article_reactions SET reactions = ? WHERE article_id = ?`).run(JSON.stringify(parseReactions), getId)

        return res.status(200).send("success")

    } catch (e) {
        console.log(e)
        res.status(500).send(`something went wrong when adding a reaction`)
    }
})
app.get("/articles/reactions/:id", (req, res) => {
    let getId = req.params.id
    if (!getId) return res.status(400).send("provided an id");

    return res.json(db.prepare(`SELECT * FROM article_reactions WHERE article_id = ?`).get(getId))
})

const keyMap = new Map();

function checkTrophyRequirements(userdata, trophyid, visitedPage = false) {
    if (!(trophyid in trophies)) return false;
    let getTrophyO = trophies[trophyid]
    if ("req" in getTrophyO) {

        let combinedUserInv = []

        let reqUserData = {
            exclusive_icons: [],
            critters: [],
            page: visitedPage,
        }
        try {
            reqUserData.exclusive_icons = JSON.parse(userdata.exclusive_icons);
            reqUserData.critters = JSON.parse(userdata.critters);
            let getUserTrophies = JSON.parse(userdata.trophies);

            if (getUserTrophies.includes(trophyid)) return false;

            combinedUserInv = combinedUserInv.concat(reqUserData.exclusive_icons)
            combinedUserInv = combinedUserInv.concat(reqUserData.critters)
        } catch (e) {
            // if json is corrupted
        }

        let getTrophyReq = Object.keys(getTrophyO.req)

        let combinedReqs = []

        for (let i = 0; i < getTrophyReq.length; i++) {
            const key = getTrophyReq[i];
            let getReq = getTrophyO.req[key];
            if (key == "page" && visitedPage == getReq) { // 99% of current trophies are just "go to page to get trophy"
                break;
            }
            if (key == "all_hw") {
                return seasonal.every(item => {
                    if (item.type == "icon") {
                        return reqUserData.exclusive_icons.includes(item.id)
                    } else if (item.type == "critter") {
                        return reqUserData.critters.includes(item.id)
                    } else {
                        return false;
                    }
                });
            }

            if (!reqUserData[getReq]) return false;

            combinedReqs = combinedReqs.concat(getReq)
        }

        if (!visitedPage) {
            return combinedReqs.filter(requiredItem => combinedUserInv.includes(requiredItem)).length == combinedReqs.length
        } else {
            return getTrophyO.req["page"] == visitedPage
        }

    } else {
        return false;
    }
}

app.post("/grant", (req, res) => {
    if (!req.user) return res.sendStatus(401);
    try {
        req.user.trophies = JSON.parse(req.user.trophies);
    } catch (e) {
        return res.status(500).send("what.")
    }

    let reqUserData = {
        exclusive_icons: [],
        critters: []
    }
    try {
        reqUserData.exclusive_icons = JSON.parse(userdata.exclusive_icons);
        reqUserData.critters = JSON.parse(userdata.critters);
    } catch (e) {
        // if json is corrupted
    }

    let grantTypes = {
        icon: icons,
        critter: critters,
        trophy: trophies,
    }

    const getSentData = req.body
    if (!getSentData.type) return res.status(400).json({ res: "fail", reason: "Didn't include a type. INCLUDE A TYPE!" });
    if (!getSentData.id) return res.status(400).json({ res: "fail", reason: "Didn't include an id. INCLUDE AN ID!" });

    let getJson = grantTypes[getSentData.type];
    if (!getJson) return res.status(400).json({ res: "fail", reason: `${getSentData.type} is not a real type!` })
    let getObject = getJson[getSentData.id]
    if (!getObject) return res.status(400).json({ res: "fail", reason: `${getSentData.id} is not a real id!` })

    if (getSentData.type != "trophy") {
        //more modular stuff heresies
    } else {
        // lets test this, so i want you to like, make a random thing that does a POST request to this route http://localhost:3000/grant
        if (checkTrophyRequirements(req.user, getSentData.id, req.body.visited ? req.body.visited : false)) {
            // what u want to do erm req.user does that...
            // u dont need to retrieve user info again when req.user does that, see verifyToken
            //req.user.trophies = 
            // ITS NOT AN ok hold on
            // its because sqlite doesnt accept json values
            if (req.user.trophies.includes(getSentData.id)) return res.sendStatus(403);
            req.user.trophies.push(getSentData.id)
            db.prepare("UPDATE users SET trophies = ? WHERE user_id = ?").run(JSON.stringify(req.user.trophies), req.user.user_id)

            let trophy = trophies[getSentData.id];
            if (trophy && trophy.req && trophy.req.all_hw) {

            }
            if (trophy && trophy.reward) {
                const keys = Object.keys(trophy.reward);
                for (let i = 0; i < keys.length; i++) {
                    const key = keys[i];
                    const value = trophy.reward[key];
                    switch (key) {
                        case "exclusive_icons":
                        case "badges":
                        case "critters":
                            break;
                        default:
                            return res.sendStatus(501);
                    }
                    let arr = [];
                    try {
                        arr = JSON.parse(req.user[key])
                    } catch (e) {
                        return res.sendStatus(500);
                    }
                    arr = arr.concat(Array.isArray(value) ? value : [value])
                    arr = arr.filter((item, index) => arr.indexOf(item) === index); // remove duplicates because funny
                    db.prepare(`UPDATE users SET ${key} = ? WHERE user_id = ?`).run(JSON.stringify(arr), req.user.user_id);
                }
            }
            res.sendStatus(200);
            //i. want. to return a success so i can display it omg hold on
            //wait
            // frontend /scripts/tools/trophy.js
            // ?
        } else {
            res.status(400).json({ res: "fail", reason: `get out` })
        }

    }
})


app.post("/random", (req, res) => {
    return res.sendStatus(404);;
    if (!req.user) return res.sendStatus(401);
    if (!Array.isArray(seasonal) || seasonal.length == 0) return res.sendStatus(500);
    let reqUserData = {
        exclusive_icons: [],
        critters: [],
        trophies: []
    }
    try {
        reqUserData.exclusive_icons = JSON.parse(req.user.exclusive_icons);
        reqUserData.critters = JSON.parse(req.user.critters);
        reqUserData.trophies = JSON.parse(req.user.trophies)
    } catch (e) {
        return res.status(500).send("please contact firee because the json didnt parse right")
        // if json is corrupted
    }
    let filterArr = seasonal.filter(reward => {
        switch (reward.type) {
            case "icon":
                return !reqUserData.exclusive_icons.includes(reward.id);
            case "critter":
                return !reqUserData.critters.includes(reward.id);
            default:
                return false;
        }
    });
    if (filterArr.length == 0) return res.status(400).send("no items to give, sobbing")
    const randomReward = filterArr[Math.floor(Math.random() * filterArr.length)];
    switch (randomReward.type) {
        case "icon":
            reqUserData.exclusive_icons.push(randomReward.id);
            break;
        case "critter":
            reqUserData.critters.push(randomReward.id);
            break;
        default:
            return res.status(500).send("please contact firee because omg what type is this")
    }
    db.prepare('UPDATE users SET exclusive_icons = ?, critters = ? WHERE user_id = ?').run(
        JSON.stringify(reqUserData.exclusive_icons),
        JSON.stringify(reqUserData.critters),
        req.user.user_id
    );

    if (seasonal.every(item => {
        if (item.type == "icon") {
            return reqUserData.exclusive_icons.includes(item.id)
        } else if (item.type == "critter") {
            return reqUserData.critters.includes(item.id)
        } else {
            return false;
        }
    })) {
        if (!reqUserData.trophies.includes("2026hw")) {
            reqUserData.trophies.push("2026hw")
            db.prepare("UPDATE users SET trophies = ? WHERE user_id = ?").run(JSON.stringify(reqUserData.trophies), req.user.user_id)
        }
    }

    return res.json(randomReward)
})

app.post("/buy/:item", (req, res) => {
    return res.sendStatus(404);
    if (!req.user) return res.sendStatus(401);

    const item = req.params.item;
    let reqUserData = {
        exclusive_icons: [],
        critters: [],
        trophies: []
    }
    try {
        reqUserData.exclusive_icons = JSON.parse(req.user.exclusive_icons);
        reqUserData.critters = JSON.parse(req.user.critters);
        reqUserData.trophies = JSON.parse(req.user.trophies);
    } catch (e) {
        return res.status(500).send("please contact firee because the json didnt parse right")
        // if json is corrupted
    }
    if (reqUserData.critters.includes(item) || reqUserData.exclusive_icons.includes(item)) return res.status(403).send("You already bought that!");
    if (critters[item] && critters[item].price) {
        if (req.user.candies < critters[item].price) return res.status(403).send("Not enough candies!");
        reqUserData.critters.push(item);
        db.prepare('UPDATE users SET candies = candies - ?, critters = ? WHERE user_id = ?').run(critters[item].price, JSON.stringify(reqUserData.critters), req.user.user_id);
    } else if (icons[item] && icons[item].price) {
        if (req.user.candies < icons[item].price) return res.status(403).send("Not enough candies!");
        reqUserData.exclusive_icons.push(item);
        db.prepare('UPDATE users SET candies = candies - ?, exclusive_icons = ? WHERE user_id = ?').run(icons[item].price, JSON.stringify(reqUserData.exclusive_icons), req.user.user_id);
    } else {
        return res.sendStatus(404);
    }
    if (seasonal.every(item => {
        if (item.type == "icon") {
            return reqUserData.exclusive_icons.includes(item.id)
        } else if (item.type == "critter") {
            return reqUserData.critters.includes(item.id)
        } else {
            return false;
        }
    })) {
        if (!reqUserData.trophies.includes("2026hw")) {
            reqUserData.trophies.push("2026hw")
            db.prepare("UPDATE users SET trophies = ? WHERE user_id = ?").run(JSON.stringify(reqUserData.trophies), req.user.user_id)
        }
    }

    return res.sendStatus(200);
})

//1793404801000
const HWDATE = Date.now() - 10
// 1793491200000
const EXPIRY = 1793491200000

const cooldown = new Map();

function checkCooldown(user_id) {
    const now = Date.now();
    const last = cooldown.get(user_id);
    const remaining = 180_000 - (now - last);
    if (remaining > 0) return false;
    cooldown.set(user_id, now);
    return true;
}

app.post("/doreme", (req, res) => {
    return res.sendStatus(404);
    if (!req.user) return res.sendStatus(401);

    if (Date.now() < HWDATE) return res.status(403).send("TIME!");
    if (Date.now() > EXPIRY) return res.status(403).send("TIME!");

    if (!checkCooldown(req.user.user_id + "_" + req.body.door_id)) {
        console.log(cooldown)
        return res.status(403).send("YOU'RE TOO FAST!");
    }

    let rolled = "good"
    if (Math.random() <= 0.6) rolled = "bad";

    let handout = Math.floor(Math.random() * 5) + 1;

    if (rolled == "good") {
        handout += Math.floor(Math.random() * 10) + 1;
    }

    db.prepare('UPDATE users SET candies = candies + ? WHERE user_id = ?').run(handout, req.user.user_id);

    res.status(200).send({ rolled, handout, candy: req.user.candies + handout })
})

app.get("/users", (req, res) => {
    let page = parseInt(req.query.page) || 0
    if (isNaN(page) || page < 0) page = 0;
    return res.json({ users: db.prepare('SELECT user_id, username, joined, lastOnline, icon, badges, badgeColor, trophies, critter_selected FROM users ORDER BY joined DESC LIMIT 20 OFFSET ?').all((20 * page)), count: db.prepare('SELECT count(*) FROM users').pluck().get() })
})
app.get("/leaderboard", (req, res) => {
    let by = req.query.by || ""
    if (!["candies"].includes(by)) return res.status(400).send(`no query found or not allowed`);
    try {
        return res.json({ list: db.prepare(`SELECT user_id, username, icon, candies FROM users ORDER BY candies DESC LIMIT 10`).all(by) })
    } catch (e) {
        return res.status(400).send(e)
    }
})
// announcement?

app.get("/servertime", (req, res) => {
    return res.json(Date.now())
})

//CHRISTMAS
app.get("/xmas/calendar", (req, res) => {
    if (!req.user) return res.sendStatus(401);
    let getCurrentDate = new Date(Date.now())
    //getCurrentDate.getUTCMonth()+1 == 12 && getCurrentDate.getUTCDate() <= 25
    let obtainedRewards = []
    let obtainedBaubles = req.user.baubles
    if (getCurrentDate.getUTCMonth() + 1 == 12 && getCurrentDate.getUTCDate() <= 25) {
        const userData = req.user
        let adventReward = seasonal[getCurrentDate.getUTCDate() - 1]
        if (!adventReward) return res.status(500).send(`adventreward not valid idiot`);

        let reqUserData = {
            icon: [],
            critter: [],
            banner: [],
        }
        try {
            reqUserData.icon = JSON.parse(userData.exclusive_icons);
            reqUserData.critter = JSON.parse(userData.critters);
            reqUserData.banner = JSON.parse(userData.banners)
        } catch (e) {
            return res.status(500).send("please contact firee because the json didnt parse right")
            // if json is corrupted
        }

        if (!reqUserData[adventReward[0].type].includes(adventReward[0].id)) {
            obtainedRewards.push(adventReward)
            obtainedBaubles += adventReward[1]
            try {
                reqUserData[adventReward[0].type].push(adventReward[0].id)

                db.prepare('UPDATE users SET exclusive_icons = ?, critters = ?, banners = ?, baubles = ? WHERE user_id = ?').run(
                    JSON.stringify(reqUserData.icon),
                    JSON.stringify(reqUserData.critter),
                    JSON.stringify(reqUserData.banner),
                    userData.baubles + adventReward[1],
                    userData.user_id
                );
            } catch (e) {
                return res.status(500).send(`database error`)
            }
        }

        return res.status(200).json({
            obtained: obtainedRewards,
            inventory: reqUserData,
            currentBaubles: obtainedBaubles
        })
    } else {
        return res.status(403).send(`It is not advent calendar time! What are you doing!?`)
    }
})
function getRandomInt(max) {
    return Math.floor(Math.random() * max);
}
function getTreeIdentifier() {
    let abc = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z"]
    let randint = getRandomInt(abc.length - 1)
    if (randint <= 0) randint = 0;
    if (randint >= abc.length - 1) randint = abc.length - 1;

    return `${Date.now()}${abc[randint]}`
}
let treeapicd = []
app.get("/xmas/decoration", (req, res) => {
    if (!req.user) return res.sendStatus(401);
    const userData = req.user

    let getTree = db.prepare(`SELECT * FROM xmas_trees WHERE author_id = ?`).get(userData.user_id)
    if (getTree) {
        return res.json(getTree)
    } else {
        return res.sendStatus(204)
    }
})
app.post("/xmas/decoration/add/:id", (req, res) => {
    if (!req.user) return res.sendStatus(401);
    const userData = req.user
    if (!req.params.id) return res.status(400).send(`send a decoration id`);
    if (!XMAS_DECO.includes(req.params.id)) return res.status(400).send("invalid id");
    if (treeapicd.includes(userData.user_id)) return res.status(429).send(`please wait before doing tree stuff again`);

    try {

        let reqTreeData = []

        let getTree = db.prepare(`SELECT * FROM xmas_trees WHERE author_id = ?`).get(userData.user_id)

        if (!getTree) {
            db.prepare(`INSERT INTO xmas_trees (author_id) VALUES (?)`).run(userData.user_id)
            getTree = db.prepare(`SELECT * FROM xmas_trees WHERE author_id = ?`).get(userData.user_id)
            reqTreeData = []
        } else {
            try {
                reqTreeData = JSON.parse(getTree.decorations)
            } catch (e) {
                return res.status(500).send(`error parsing tree JSON`)
            }
        }
        if (reqTreeData.length >= 64) return res.status(418).send(`cannot have more than 64 decorations, remove some!`);

        reqTreeData.push({
            decoration: req.params.id,
            identifier: getTreeIdentifier(),
            position: { x: 0, y: 0 },
        })

        db.prepare('UPDATE xmas_trees SET decorations = ? WHERE author_id = ?').run(JSON.stringify(reqTreeData), userData.user_id);
        treeapicd.push(userData.user_id)
        setTimeout(() => {
            try {
                treeapicd.splice(treeapicd.indexOf(userData.user_id), 1)
            } catch (error) {
                console.log(e)
                console.log(`something went wrong when removing someone off the save cd`)
            }
        }, 500);
        return res.status(200).send(reqTreeData[reqTreeData.length - 1])
    } catch (e) {
        console.log(e)
        return res.sendStatus(500);
    }
    return res.status(500).send(`something went seriously wrong if it ended here`);
})
app.post("/xmas/decoration/del/:identifier", (req, res) => {
    if (!req.user) return res.sendStatus(401);
    const userData = req.user
    if (!req.params.identifier) return res.status(400).send(`send a decoration identifier`);
    if (treeapicd.includes(userData.user_id)) return res.status(429).send(`please wait before doing tree stuff again`);

    try {
        let reqTreeData = []
        let getTree = db.prepare(`SELECT * FROM xmas_trees WHERE author_id = ?`).get(userData.user_id)
        if (!getTree) return res.sendStatus(404);
        reqTreeData = JSON.parse(getTree.decorations)

        let findDecoration
        for (let i = 0; i < reqTreeData.length; i++) {
            const dec = reqTreeData[i];
            if (dec.identifier == req.params.identifier) {
                findDecoration = dec
                break
            }
        }
        if (findDecoration) {
            console.log(`DELETING `, findDecoration)
            reqTreeData.splice(reqTreeData.indexOf(findDecoration), 1)
            db.prepare('UPDATE xmas_trees SET decorations = ? WHERE author_id = ?').run(JSON.stringify(reqTreeData), userData.user_id);
            treeapicd.push(userData.user_id)
            setTimeout(() => {
                try {
                    treeapicd.splice(treeapicd.indexOf(userData.user_id), 1)
                } catch (error) {
                    console.log(e)
                    console.log(`something went wrong when removing someone off the save cd`)
                }
            }, 500);
            return res.sendStatus(200);
        } else {
            return res.sendStatus(400);
        }

    } catch (e) {
        console.log(e)
        return res.sendStatus(500)
    }
})
app.post("/xmas/decoration/save", (req, res) => {
    if (!req.user) return res.sendStatus(401);
    const userData = req.user
    if (!req.body.deco) return res.status(400).send(`no deco to work with`)
    if (treeapicd.includes(userData.user_id)) return res.status(429).send(`please wait before doing tree stuff again`);
    try {
        let reqTreeData = []
        let getTree = db.prepare(`SELECT * FROM xmas_trees WHERE author_id = ?`).get(userData.user_id)
        if (!getTree) return res.sendStatus(404);
        reqTreeData = JSON.parse(getTree.decorations)

        for (let i = 0; i < req.body.deco.length; i++) {
            const decoration = req.body.deco[i];
            if (XMAS_DECO.includes(decoration.id)) {
                let findDecoration
                for (let i = 0; i < reqTreeData.length; i++) {
                    const dec = reqTreeData[i];
                    if (dec.identifier == decoration.identifier) {
                        findDecoration = dec
                        break
                    }
                }
                if (findDecoration) {
                    findDecoration.position = decoration.position
                } else {
                    if (reqTreeData.length >= 64) return res.status(418).send(`cannot save, you have more than 64 decorations, remove some!`);
                    reqTreeData.push({
                        decoration: decoration.id,
                        identifier: decoration.identifier,
                        position: decoration.position,
                    })
                }
            }
        }
        db.prepare('UPDATE xmas_trees SET decorations = ? WHERE author_id = ?').run(JSON.stringify(reqTreeData), userData.user_id);
        treeapicd.push(userData.user_id)
        setTimeout(() => {
            try {
                treeapicd.splice(treeapicd.indexOf(userData.user_id), 1)
            } catch (error) {
                console.log(e)
                console.log(`something went wrong when removing someone off the save cd`)
            }
        }, 1500);
        return res.sendStatus(200)
    } catch (e) {
        console.log(e)
        return res.status(500).send(`error when saving data`)
    }
})

// this is probably genuinely the most horrendous code i have ever written and firee stab me 34872 times until there is nothing left
// in me
app.post("/xmas/tree/submit", (req, res) => {
    // fuck it firee already reviewed it
    if (!req.user) return res.sendStatus(401);
    const userData = req.user
    if (userData.submitted_tree == 1) return res.status(403).send(`you already submitted a tree you greedy`);
    try {

        let reqTreeData = []
        let getTree = db.prepare(`SELECT * FROM xmas_trees WHERE author_id = ?`).get(userData.user_id)
        if (!getTree) return res.sendStatus(404);
        reqTreeData = JSON.parse(getTree.decorations)

        const treeCanvas = createCanvas(360, 360)
        const ctx = treeCanvas.getContext("2d")

        loadImage(`${APIURL}assets/site/seasonal/xmas/tree.png`).then((image) => {
            ctx.drawImage(image, 0, 0)

            submit_tree(reqTreeData, res, treeCanvas, ctx, {
                user: userData,
            });
        })

    } catch (e) {
        console.log(e)
        return res.sendStatus(500)
    }
})

async function submit_tree(treedata, res, canvas, ctx, params) {
    try {
        for (let i = 0; i < treedata.length; i++) {
            const deco = treedata[i]
            await loadImage(`${APIURL}assets/site/seasonal/xmas/deco/${deco.decoration}.png`).then((image) => {
                ctx.drawImage(image, deco.position.x, deco.position.y)
            })
        }
        console.log(`all decorations loaded now saving image`)

        let getURL = canvas.toDataURL()
        send_tree_sub({ user: `${params.user.username} (ID: ${params.user.user_id})`, userid: params.user.user_id, dataurl: getURL.split(",")[1] }, res)

        /*fs.readFile(`data/treesub/TESTING-tree${params.user.user_id}.png`, (e) => {
            console.log(`IMAGE READ: ${e}`)
            if (e) {
                console.log(`writing new image`)
                fs.writeFile(`data/treesub/TESTING-tree${params.user.user_id}.png`, getURL.split(",")[1], { encoding: "base64" }, (err) => {
                    if (err) {
                        console.error('Error saving image:', err);
                        return res.status(500).send(`something went wrong when saivng image`)
                    } else {
                        console.log(`submitting tree image`)
                        send_tree_sub({ user: `${params.user.username} (ID: ${params.user.user_id})`, userid: params.user.user_id, dataurl: getURL}, res)
                    }
                })
            } else {
                return res.status(HTTPStatus.teapot).send("you have already submitted an image stop being greedy")
            }
        })*/
    } catch (e) {
        console.error(e)
        return res.status(500).send(`something went wrong in tree submission`)
    }
}

async function send_tree_sub(param, httpres) {
    try {
        const form = new FormData();
        form.append(
            'payload_json',
            JSON.stringify({
                content: `Submitted by ${param.user}`,
                username: 'Christmas Tree Submission',
                thread_name: `${param.user} Tree Submission`
            }),
        );
        const buffer = Buffer.from(param.dataurl, "base64");
        //const buffer = fs.readFileSync(`data/treesub/TESTING-tree${param.userid}.png`);

        form.append('file', new Blob([buffer], { type: "image/png" }), "save_img.png")
        const res = await fetch(treeSubmissionWebhook, {
            method: 'POST',
            body: form,
        });
        console.log(`image submitted`)
        console.log(res.status);
        /*fs.unlink(`data/treesub/TESTING-tree${param.userid}.png`, (e)=>{
            console.log(e)
        })*/
        db.prepare(`UPDATE users SET submitted_tree = 1 WHERE user_id = ?`).run(param.userid)
        return httpres.status(200).send(`image submitted successfully`)
    } catch (error) {
        console.error(error)
        return httpres.status(500).send(`issue sending tree submission`)
    }
}
// end

app.get("/version", (req, res) => {
    return res.status(200).send(`11/12/2026`)
})

app.get("/user/mail", (req, res) => {
    if (!req.user) return res.sendStatus(HTTPStatus.unauthorised);
    const userData = req.user

    let findMail = db.prepare(`SELECT * FROM mail WHERE recipient_id = ? OR recipient_id = -1`).all(userData.user_id)
    if (!findMail) return res.sendStatus(HTTPStatus.notfound);

    return res.json({
        user: userData.user_id,
        mail: findMail
    })

})

function checkValidJSONKey(json, key) {
    if (key in json) {
        return true;
    } else {
        return false;
    }
}

app.post("/user/mail/send", (req, res) => {
    if (!req.user) return res.sendStatus(HTTPStatus.unauthorised);
    if (!isAuthorised(req.user)) return res.sendStatus(HTTPStatus.unauthorised);
    if (isAuthorised(req.user) != adminTier.ADMIN) return res.sendStatus(HTTPStatus.unauthorised);
    if (isNaN(req.body.recipient)) return res.sendStatus(HTTPStatus.bad_request);

    const senderData = req.user

    if (req.body.recipient != -1) { // only check for valid user if not -1
        let recipientData = db.prepare("SELECT user_id FROM users WHERE user_id = ?").get(req.body.recipient)
        if (!recipientData) return res.sendStatus(HTTPStatus.bad_request);
    }

    try {
        let itemPass = true
        if (req.body.items.length >= 1) {
            for (let i = 0; i < req.body.items.length; i++) {
                const item = req.body.items[i];
                // reluctantly thanking nova
                if ("count" in item) {
                    const n = Number(item.count);
                    if (!Number.isInteger(n) || n < -9999 || n > 9999) return res.status(HTTPStatus.bad_request).send(`send a valid count numpty`);
                    item.count = n;
                }
                let checkingJSON
                switch (item.type) {
                    case "icon":
                        checkingJSON = icons
                        break;
                    case "critter":
                        checkingJSON = critters
                        break;
                    case "banner":
                        checkingJSON = banners
                        break;
                    case "item":
                        checkingJSON = items
                    default:
                        break;
                }
                if (item.type != "currency") {
                    if (!checkValidJSONKey(checkingJSON, item.id)) {
                        itemPass = false
                        break;
                    }
                }
            }
        }

        if (!itemPass) return res.status(HTTPStatus.bad_request).send(`failed pass`)

        db.prepare('INSERT INTO mail (author_id, recipient_id, message_title, message_content, message_items, timestamp) VALUES (?, ?, ?, ?, ?, ?)')
            .run(senderData.username, req.body.recipient, req.body.title, req.body.content, JSON.stringify(req.body.items), Date.now());

        return res.sendStatus(200)

    } catch (e) {
        console.error(e)
        return res.sendStatus(HTTPStatus.internal_server_error)
    }
})
function getUserDataInventory(userData) {
    let userInventory = {
        icons: JSON.parse(userData.exclusive_icons),
        critters: JSON.parse(userData.critters),
        banners: JSON.parse(userData.banners),
        items: JSON.parse(userData.items),
        candy: userData.candies,
        baubles: userData.baubles
    }
    return userInventory;
}
app.post("/user/mail/read", (req, res) => {
    // -1 for mail received for everyone
    if (!req.user) return res.sendStatus(HTTPStatus.unauthorised);
    const userData = req.user
    let userInventory = {
        icons: JSON.parse(userData.exclusive_icons),
        critters: JSON.parse(userData.critters),
        banners: JSON.parse(userData.banners),
        items: JSON.parse(userData.items),
        candy: userData.candies,
        baubles: userData.baubles
    }
    let getRead
    let changedInventory = false
    try {

        let getMail = db.prepare("SELECT * FROM mail WHERE recipient_id = ? OR recipient_id = -1").all(userData.user_id)
        if (!getMail) return res.status(204).send(`no mail to read`); // no mail to read

        for (let i = 0; i < getMail.length; i++) {
            const mail = getMail[i];
            let parseRead = JSON.parse(mail.read)
            getRead = parseRead
            if (!parseRead.includes(userData.user_id)) {
                let receiving = JSON.parse(mail.message_items)

                function checkInventory(array, id) {
                    if (array.includes(id)) return true;
                    return false;
                }

                receiving.forEach(item => {
                    switch (item.type) {
                        case 'item':
                            let iterations = 1
                            if ("count" in item) {
                                iterations = item.count
                            }
                            for (let i = 0; i < iterations; i++) {
                                userInventory.items.push(item.id)
                            }
                            changedInventory = true
                            break;
                        case 'icon':
                            if (checkInventory(userInventory.icons, item.id.split("/")[1])) return;
                            userInventory.icons.push(item.id.split("/")[1])
                            changedInventory = true
                            break;
                        case 'critter':
                            if (checkInventory(userInventory.critters, item.id)) return;
                            userInventory.critters.push(item.id)
                            changedInventory = true
                            break;
                        case 'banner':
                            if (checkInventory(userInventory.banners, item.id.split("/")[1])) return;
                            userInventory.banners.push(item.id.split("/")[1])
                            changedInventory = true
                            break;
                        case 'currency':
                            if (item.id == "baubles") {
                                userInventory.baubles += item.count
                            }
                            if (item.id == "candies") {
                                userInventory.candy += item.count
                            }
                            changedInventory = true
                            break;
                        default:
                            break;
                    }
                })
                parseRead.push(userData.user_id)
                db.prepare("UPDATE mail SET read = ? WHERE message_id = ?").run(JSON.stringify(parseRead), mail.message_id)
            }
        }

        console.log(`finally doing db updates`)
        if (changedInventory) {
            db.prepare("UPDATE users SET exclusive_icons = ?, critters = ?, banners = ?, items = ?, candies = ?, baubles = ? WHERE user_id = ?")
                .run(JSON.stringify(userInventory.icons), JSON.stringify(userInventory.critters), JSON.stringify(userInventory.banners), JSON.stringify(userInventory.items), userInventory.candy, userInventory.baubles,
                    userData.user_id);
        }

        return res.sendStatus(200)
    } catch (e) {
        console.error(e)
        return res.sendStatus(HTTPStatus.internal_server_error)
    }
})

app.post("/user/item/:id", (req, res) => {
    if (!req.user) return res.sendStatus(HTTPStatus.unauthorised);
    const userData = req.user
    if (!req.params.id) return res.sendStatus(HTTPStatus.bad_request);
    if (!(req.params.id in items)) return res.sendStatus(HTTPStatus.bad_request);

    try {
        let userItems = JSON.parse(req.user.items)
        if (!userItems.includes(req.params.id)) return res.sendStatus(HTTPStatus.unauthorised);

        let getInv = getUserDataInventory(userData)

        let success = false
        let sending = ``
        switch (req.params.id) { // tell me there's a better way of doing something like this because jesus christ man adding any more items will force me to callapse EVERYTHING!
            // also a nightmare to inspect later but idk maybe like put it in a different js file? is that something possible??? importing?????????
            case "xmascalendarvoucher":
                let getCurrentDate = new Date(Date.now())
                if (getCurrentDate.getUTCMonth() + 1 == 12 && getCurrentDate.getUTCDate() <= 25) {
                    let found
                    for (let i = 0; i < seasonal.length; i++) {
                        const advent = seasonal[i];
                        let getSeasonalReward = advent[0]
                        let checkingInventory
                        switch (getSeasonalReward.type) {
                            case "icon":
                                checkingInventory = getInv.icons
                                break;
                            case "critter":
                                checkingInventory = getInv.critters
                                break;
                            case "banner":
                                checkingInventory = getInv.banners
                                break;
                            default:
                                return res.sendStatus(HTTPStatus.bad_request)
                                break;
                        }
                        if (!checkingInventory.includes(getSeasonalReward.id) && i + 1 < getCurrentDate.getUTCDate()) {
                            found = advent
                            break;
                        }
                    }
                    if (found) {
                        let getReward = found[0]
                        let getBaubles = found[1]
                        getInv.baubles += getBaubles
                        switch (getReward.type) {
                            case "icon":
                                getInv.icons.push(getReward.id)
                                break;
                            case "critter":
                                getInv.critters.push(getReward.id)
                                break;
                            case "banner":
                                getInv.banners.push(getReward.id)
                                break;
                            default:
                                break;
                        }
                        getInv.items.splice(getInv.items.indexOf("xmascalendarvoucher"), 1)

                        db.prepare("UPDATE users SET exclusive_icons = ?, critters = ?, banners = ?, baubles = ?, items = ? WHERE user_id = ?")
                            .run(JSON.stringify(getInv.icons), JSON.stringify(getInv.critters), JSON.stringify(getInv.banners), getInv.baubles, JSON.stringify(getInv.items),
                                userData.user_id);

                        return res.sendStatus(200)
                    } else {
                        return res.status(204).send(`No reward to give. Item not removed.`)
                    }
                } else {
                    getInv.baubles += 15
                    db.prepare("UPDATE users SET baubles = ? WHERE user_id = ?").run(getInv.baubles, userData.user_id)
                    return res.sendStatus(200)
                }
                break;
            default:
                break;
        }
        return res.sendStatus(500)
    } catch (e) {
        console.error(e)
        return res.sendStatus(500)
    }
})

//buytton
app.get("/button", (req, res) => {
    if (!req.user) return res.sendStatus(HTTPStatus.unauthorised);
    const userData = req.user

    try {

        let getNum = db.prepare("SELECT buttonnum FROM users WHERE user_id = ?").get(userData.user_id)
        let getLB = db.prepare("SELECT user_id, username, buttonnum FROM users ORDER BY buttonnum DESC LIMIT 10").all()

        return res.json({ number: getNum, leaderboard: getLB })

    } catch (e) {
        console.error(e)
        return res.sendStatus(HTTPStatus.internal_server_error)
    }
})
app.post("/button/click", (req, res) => {
    if (!req.user) return res.sendStatus(HTTPStatus.unauthorised);
    const userData = req.user
    try {

        let getNum = db.prepare("SELECT buttonnum FROM users WHERE user_id = ?").get(userData.user_id)

        let newNumber = getNum.buttonnum + 1

        if ( Math.random() * 1000 <= getNum.buttonnum) {
            newNumber = 0
        }

        db.prepare("UPDATE users SET buttonnum = ? WHERE user_id = ?").run(newNumber, userData.user_id)

        return res.json({new: newNumber})

    } catch (e) {
        console.error(e)
        return res.sendStatus(HTTPStatus.internal_server_error)
    }
})


// verify stuff

const sha512 = (str) => crypto.createHash('sha512').update(str).digest('hex');

const disconnectGrace = new Map();

io.on("connection", async (socket) => {
    const token = (socket.handshake.auth && socket.handshake.auth.token) || "0";
    const ip = (socket.handshake.auth && socket.handshake.auth.id) || "0";

    let userData = null;
    if (token.length > 25) {
        try {
            userData = await verifyToken(token)
        } catch (e) { }
    }

    socket.emit('reconnect', sprites.filter(x => x.ip != ip), announcements);

    if (userData == null) {
        socket.emit('youarespectator')
    }

    if (token == "0" && ip == "0") return;

    clearTimeout(disconnectGrace.get(ip))
    disconnectGrace.delete(ip)
    socket.on('addsprite', () => {
        let ipData = sprites.find(x => x.ip == ip);
        if (ipData) {
            ipData.connected = true;
            return;
        }
        if (userData) {
            console.log(`[${ip}] Add new critter`, userData.critter_selected);
            socket.broadcast.emit('addsprite', ip, userData.critter_selected, userData.username)
            sprites.push({ ip, id: userData.critter_selected, username: userData.username, connected: true })
        } else {
            socket.broadcast.emit('addspectator', ip)
            sprites.push({ ip, id: null, connected: true })
        }
    })
    socket.on('delsprite', () => {
        let ipData = sprites.find(x => x.ip == ip);
        if (ipData) {
            if (userData) {
                if (ipData.username != userData.username) {
                    console.log(`fuck you 2`)
                    return
                };
                console.log(`[${ip}] Delete critter`, ipData.id);
                socket.broadcast.emit('delsprite', ip)
            } else {
                socket.broadcast.emit('delspectator', ip)
            }
            sprites.splice(sprites.indexOf(ipData), 1)
        }
    })
    socket.on('changesprite', (id) => {
        let ipData = sprites.find(x => x.ip == ip);
        if (ipData) {
            if (userData) {
                if (ipData.username != userData.username) {
                    console.log(`fuck you 3`)
                    return
                };
                try {
                    // probably check if the +alt they're setting actually exists later but im tired
                    let splitID = id.split("+")
                    if (critters[splitID[0]].default == true) {
                        db.prepare('UPDATE users SET critter_selected = ? WHERE user_id = ?').run(id, userData.user_id);
                        console.log(`[${ip}] Change sprite from ${ipData.id} to ${id}`);
                        socket.broadcast.emit('changesprite', ip, id, ipData.id, userData.username)
                        ipData.id = id;
                    } else {
                        let usercritters = JSON.parse(userData.critters);
                        if (usercritters.includes(splitID[0])) {
                            db.prepare('UPDATE users SET critter_selected = ? WHERE user_id = ?').run(id, userData.user_id);
                            console.log(`[${ip}] Change sprite from ${ipData.id} to ${id}`);
                            socket.broadcast.emit('changesprite', ip, id, ipData.id, userData.username)
                            ipData.id = id;
                        }
                    }
                } catch (e) {
                    console.log(e)
                    console.error(`[${ip}] Couldn't change sprite, JSON invalid?`)
                }
            }
        }
    })
    socket.on('disconnect', () => {
        let ipData = sprites.find(x => x.ip == ip);
        if (ipData) {
            ipData.connected = false;
            disconnectGrace.set(ip, setTimeout(function () {
                let ipData2 = sprites.find(x => x.ip == ip);
                if (ipData2) {
                    if (!ipData2.connected) {
                        if (userData) {
                            if (ipData2.username != userData.username) return;
                            db.prepare('UPDATE users SET lastOnline = ? WHERE user_id = ?').run(Date.now(), userData.user_id)
                            console.log(`[${ip}] [Disconnect] Delete critter`, ipData.id);
                            socket.broadcast.emit('delsprite', ip)
                        } else {
                            console.log(`[${ip}] [Disconnect] Delete spectator`);
                            socket.broadcast.emit('delspectator', ip)
                        }
                        sprites.splice(sprites.indexOf(ipData), 1)
                    }
                }
            }, 10000))
        }
    })
})

app.all('/', (_, res) => {
    res.redirect("https://engine.nefarkitti.dev");
})

let TESTING = false

server.listen(3000, async () => {
    console.log("Listening on port 3000!");
    try {
        if (process.env.TESTING == 1) {
            APIURL = `http://localhost:5500/`
        } else {
            APIURL = `https://efc.nefarkitti.dev/`
        }
        reactions = await (await fetch(`${APIURL}assets/jsons/reactions.json`)).json();
        articles = await (await fetch(`${APIURL}assets/jsons/news.json`)).json();
        banners = await (await fetch(`${APIURL}assets/jsons/profile/banners.json`)).json();
        critters = await (await fetch(`${APIURL}assets/jsons/critters.json`)).json();
        badges = await (await fetch(`${APIURL}assets/jsons/profile/badges.json`)).json();
        icons = await (await fetch(`${APIURL}assets/jsons/profile/icons.json`)).json();
        trophies = await (await fetch(`${APIURL}assets/jsons/profile/trophies.json`)).json();
        seasonal = await (await fetch(`${APIURL}assets/jsons/seasonal/advent_calendar.json`)).json();
        XMAS_DECO = await (await fetch(`${APIURL}assets/jsons/seasonal/christmas_decor.json`)).json();
        items = await (await fetch(`${APIURL}assets/jsons/items.json`)).json();
        if (TESTING) {
            console.log(`Running Test Jsons`)
        } else {
            console.log(`Running Live Jsons`)
        }

        /*let test = [
        ]


        console.log(`--- PROFANITY TEST ---`)
        let fails = 0
        let passes = 0
        for (let i = 0; i < test.length; i++) {
            const element = test[i];
            let checkUsername = profanityCheckv2(element);
            if (checkUsername) {
                console.log(`${element}: ✘ / ${checkUsername}`)
                fails++
            } else {
                console.log(`${element}: ✓`)
                passes++
            }
        }
        console.log(`// ${test.length} tests (${passes} passed / ${fails} failed)`)
        console.log(`--- PROFANITY TEST ---`)*/

    } catch (e) {
        console.log("Couldn't get some URLS!");
        console.error(e)
        if (TESTING) {
            console.log(`Please enable the 5500 live server first before starting the backend`)
        }
    }
});
