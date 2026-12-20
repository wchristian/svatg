// Clicking ELITE in the footer opens a block with random names from the greetings
// in SVatG's releases, lets a highlight jump between them while others take the
// place of some, and then opens the website of the one it settles on. Clicking a
// name opens its website instead.

const highlightDuration = 3000;
const firstStepDuration = 50;
const stepSlowdown = 1.1;
const shareReplacedPerStep = 0.05;
const fadeDuration = 300;
const swipeDuration = 200;
const pauseBeforeLeaving = 700;

let greetingsTimer;

document.addEventListener("DOMContentLoaded", function () {
    document.getElementById("elite").addEventListener("click", toggleGreetings);
    document.getElementById("greetings").addEventListener("click", stopAtClickedName);
    document.getElementById("greetings").addEventListener("auxclick", stopAtClickedName);
});

// Browsers can bring the page back as it was left, with the block still open.
window.addEventListener("pageshow", function (event) {
    if (event.persisted) closeGreetings();
});

function toggleGreetings(event) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

    event.preventDefault();
    if (!document.getElementById("greetings").hidden) return closeGreetings();

    moveHighlight(showRandomNames(), stepDurations());
}

function closeGreetings() {
    clearTimeout(greetingsTimer);
    document.getElementById("greetings").hidden = true;
}

// Leaves opening the website to the browser, because the names are links.
function stopAtClickedName(event) {
    const box = event.target.closest(".name[href]");
    if (!box) return;

    clearTimeout(greetingsTimer);
    highlight(box);
}

function highlight(box) {
    const current = document.querySelector("#greetings .highlighted");
    if (current) current.classList.remove("highlighted");
    box.classList.add("highlighted");
    swipeIn(box);
}

// Lets the highlight swipe in like a glint on tilting glasses. A CSS animation would
// end when the highlight moves on, which early in the run is before the swipe is through.
function swipeIn(box) {
    box.animate(
        { clipPath: [glintUpTo("-0.8em"), glintUpTo("100% + 1em")] },
        { duration: swipeDuration, pseudoElement: "::after" }
    );
}

// Shows the highlight left of a slanted edge, plus a thin streak ahead of that edge.
function glintUpTo(edge) {
    const top = offset => `calc(${edge} + ${offset}em) 0`;
    const bottom = offset => `calc(${edge} + ${offset - 1}em) 100%`;
    return `polygon(0 0, ${top(0)}, ${bottom(0)}, ${bottom(0.4)}, ${top(0.4)}, ${top(0.8)}, ${bottom(0.8)}, 0 100%)`;
}

function showRandomNames() {
    const block = document.getElementById("greetings");
    block.replaceChildren();
    block.hidden = false;

    const maxHeight = block.parentNode.getBoundingClientRect().top - 20;
    block.style.maxHeight = Math.max(200, Math.min(maxHeight, window.innerHeight * 0.5)) + "px";

    for (const entity of weightedShuffle(greetedEntities)) {
        const box = document.createElement("a");
        box.className = "name";
        block.insertBefore(box, randomItem([...block.children, null]));
        setEntity(box, entity, addLabel(box, entity));
        if (block.scrollHeight <= block.clientHeight) continue;

        box.remove();
        break;
    }

    const boxes = [...block.children];
    fixRows(block, boxes);
    return boxes;
}

// Sorts by random keys that tend to be higher for greater weights, which gives the
// same odds as drawing the entities one by one (Efraimidis and Spirakis, 2006).
function weightedShuffle(entities) {
    return entities
        .map(entity => ({ entity, key: Math.random() ** (1 / entity[1]) }))
        .sort((a, b) => b.key - a.key)
        .map(({ entity }) => entity);
}

function randomItem(items) {
    return items[Math.floor(Math.random() * items.length)];
}

function addLabel(box, entity) {
    const label = document.createElement("span");
    label.textContent = entity[0];
    label.style.setProperty("--color", colorOf(entity));
    box.append(label);
    return label;
}

// Steps around the color wheel by the golden angle, which keeps the hues of any
// number of entities well spread.
function colorOf(entity) {
    return `hsl(${greetedEntities.indexOf(entity) * 137.508 % 360}, 75%, 70%)`;
}

function setEntity(box, entity, label) {
    box.entity = entity;
    if (entity[2]) box.href = entity[2];
    else box.removeAttribute("href");
    box.style.width = label.offsetWidth + "px";
}

// Puts each row into an element of its own, so that the names stay in their rows
// while their widths change.
function fixRows(block, boxes) {
    const tops = boxes.map(box => box.offsetTop);
    for (const top of new Set(tops)) {
        const row = document.createElement("div");
        row.append(...boxes.filter((box, index) => tops[index] === top));
        block.append(row);
    }
}

function stepDurations() {
    const durations = [];
    let total = 0;
    for (let step = firstStepDuration; total < highlightDuration; step *= stepSlowdown) {
        durations.push(step);
        total += step;
    }
    return durations.map(duration => duration * highlightDuration / total);
}

function moveHighlight(boxes, durations) {
    const settling = !durations.length;
    const current = boxes.find(box => box.classList.contains("highlighted"));
    const next = randomItem(boxes.filter(box => box !== current && (!settling || box.href)));
    if (!next) return closeGreetings();

    highlight(next);
    if (settling) {
        greetingsTimer = setTimeout(() => { window.location.href = next.href; }, pauseBeforeLeaving);
        return;
    }

    replaceSomeNames(boxes, next);
    greetingsTimer = setTimeout(moveHighlight, durations[0], boxes, durations.slice(1));
}

function replaceSomeNames(boxes, highlightedBox) {
    for (let count = Math.ceil(boxes.length * shareReplacedPerStep); count > 0; count--) {
        const box = randomItem(boxes.filter(box => box !== highlightedBox && !isAnimated(box) && !isInHoveredRow(box)));
        if (box) replaceName(box, boxes);
    }
}

function isAnimated(box) {
    return box.getAnimations({ subtree: true }).length > 0;
}

// Names in the row under the mouse stay, so that none of them moves away from a click.
function isInHoveredRow(box) {
    return box.parentNode.matches(":hover");
}

function replaceName(box, boxes) {
    const shownEntities = boxes.map(box => box.entity);
    const hiddenEntities = greetedEntities.filter(entity => !shownEntities.includes(entity));
    const maxWidth = widthAvailableTo(box);
    const oldLabel = box.firstElementChild;

    for (const entity of weightedShuffle(hiddenEntities)) {
        const label = addLabel(box, entity);
        if (label.offsetWidth > maxWidth) {
            label.remove();
            continue;
        }

        setEntity(box, entity, label);
        label.animate({ opacity: [0, 1] }, fadeDuration);
        oldLabel.animate({ opacity: [1, 0] }, { duration: fadeDuration, fill: "forwards" }).onfinish = () => oldLabel.remove();
        return;
    }
}

// Counts the other names in the row with the widths they are growing or shrinking to,
// because the widths on screen are still changing.
function widthAvailableTo(box) {
    const row = box.parentNode;
    const gaps = parseFloat(getComputedStyle(row).columnGap) * (row.children.length - 1);
    return [...row.children]
        .filter(other => other !== box)
        .reduce((width, other) => width - parseFloat(other.style.width), row.clientWidth - gaps);
}

// Name, number of releases that greet it, and website, if one was found.
const greetedEntities = [
    ["K2", 22, "https://k2.untergrund.net/"],
    ["Mercury", 21, "https://mercury.sexy/"],
    ["Nuance", 18, "https://www.nuance-family.de/"],
    ["Alcatraz", 15, "https://web.archive.org/web/20220329174351/https://alcatraz.untergrund.net/"],
    ["Titan", 15, "https://titandemo.org/"],
    ["RNO", 11, "http://www.po-rno.fi/"],
    ["#mod_shrine", 9],
    ["Poo-Brain", 8, "https://web.archive.org/web/20241202154548/https://www.poo-brain.horse/"],
    ["Rabenauge", 8, "https://www.pouet.net/groups.php?which=4778"],
    ["T$", 8, "https://www.deinmeister.de/"],
    ["Wursthupe", 8, "https://www.pouet.net/groups.php?which=12310"],
    ["Eos", 7, "https://www.pouet.net/groups.php?which=12701"],
    ["Suricrasia Online", 7, "https://suricrasia.online/"],
    ["Truck", 7, "https://demozoo.org/sceners/3143/"],
    ["xq", 7, "https://mq32.de/"],
    ["Desire", 6, "https://www.pouet.net/groups.php?which=1002"],
    ["Never", 5, "https://manx.datengang.de/archive/never/www.never.de/"],
    ["TRSI", 5, "https://trsi.org/"],
    ["Dekadence", 4, "https://www.dekadence64.org/"],
    ["dojoe", 4, "https://chaos.social/@dojoe"],
    ["dotUser", 4, "https://icosahedron.website/@dotuser"],
    ["Farbrausch", 4, "https://www.farbrausch.de/"],
    ["Furry Trash Group", 4, "http://furry.trash.group/"],
    ["Royal Belgian Beer Squadron", 4, "https://www.rbbs.be/"],
    ["SunSpire", 4, "https://www.sunspire.audio/"],
    ["5711", 3, "https://www.fiftyseveneleven.org/"],
    ["Arsenic", 3, "https://www.pouet.net/groups.php?which=1157"],
    ["bacter", 3, "https://soundcloud.com/bacter"],
    ["blackle", 3, "https://github.com/blackle"],
    ["Brainstorm", 3, "https://brainstorm.untergrund.net/"],
    ["Digital Demolition Krew", 3, "https://www.pouet.net/groups.php?which=12056"],
    ["Digital Sounds System", 3, "https://www.pouet.net/groups.php?which=6726"],
    ["epoqe", 3, "https://epoqe.group/"],
    ["ICUP", 3, "https://demozoo.org/groups/136356/"],
    ["iq", 3, "https://iquilezles.org/"],
    ["Logicoma", 3, "https://www.pouet.net/groups.php?which=12638"],
    ["netpoet", 3, "https://soundcloud.com/netpoet"],
    ["nrr", 3, "https://demozoo.org/sceners/25013/"],
    ["Oxyron", 3, "https://www.oxyron.de/"],
    ["Rift", 3, "https://www.pouet.net/groups.php?which=11428"],
    ["Slipstream", 3, "https://www.slipstreamdemo.info/"],
    ["The Unstoppable Hacker Bunch", 3, "https://www.tuhb.org/"],
    ["#3dsdev", 2],
    ["#modarchive", 2, "https://modarchive.org/"],
    ["3State", 2, "https://www.pouet.net/groups.php?which=65"],
    ["aldroid", 2, "https://demozoo.org/sceners/63755/"],
    ["Alpha Design", 2, "https://www.alphadezign.org/"],
    ["BriteLite", 2, "https://demozoo.org/sceners/937/"],
    ["CNCD", 2, "https://www.cncd.fi/"],
    ["devkitPro", 2, "https://devkitpro.org/"],
    ["Enfys", 2, "https://wetdry.world/@enfys"],
    ["fincs", 2, "https://fincs.dev/"],
    ["Gasman", 2, "https://gasman.zxdemo.org/"],
    ["Gaspode", 2, "https://soundcloud.com/gaspode8"],
    ["Haujobb", 2, "https://www.weltmarktfuehrer.de/"],
    ["JvB", 2, "https://www.pouet.net/groups.php?which=12010"],
    ["Kaomau", 2, "https://www.deviantart.com/kaomau"],
    ["Metalvotze", 2, "https://web.archive.org/web/20120501024329/http://www.ihlaid.de/"],
    ["Molive", 2, "https://mo.molive.live/"],
    ["Saga Musix", 2, "https://sagamusix.de/"],
    ["Spacepigs", 2, "https://spacepigs.xyz/"],
    ["Stroboholics", 2, "https://www.pouet.net/groups.php?which=10285"],
    ["The Dennis Courtney 5", 2, "https://web.archive.org/web/20021201182540/http://www.dc5.org/"],
    ["Ubiktune", 2, "https://ubiktune.com/"],
    ["violet", 2],
    ["#lsc", 1],
    ["#ocs crew", 1],
    ["AboodXD", 1, "https://github.com/aboood40091"],
    ["Abyss-Connection", 1, "https://abyss-connection.de/"],
    ["actual leopards", 1, "https://en.wikipedia.org/wiki/Leopard"],
    ["Adapt", 1, "https://adapt.kaverit.org/"],
    ["Akronyme Analogiker", 1, "https://www.pouet.net/groups.php?which=11278"],
    ["Andromeda", 1, "https://www.pouet.net/groups.php?which=196"],
    ["Approximate", 1, "https://web.archive.org/web/20221002130457/http://approximate.se/"],
    ["Arm", 1, "https://www.pouet.net/groups.php?which=7149"],
    ["basticé", 1],
    ["bkub", 1],
    ["BLERX", 1, "https://www.pouet.net/groups.php?which=11685"],
    ["bombe", 1, "https://mastodon.social/@Bombe"],
    ["BreakDecks", 1, "https://github.com/BreakDecks"],
    ["Calodox", 1, "https://www.pouet.net/groups.php?which=4"],
    ["Chimera Music", 1, "https://www.pouet.net/groups.php?which=10476"],
    ["Coda", 1, "https://coda.s3m.us/"],
    ["Conspiracy", 1, "https://conspiracy.hu/"],
    ["Ctrl-Alt-Test", 1, "https://www.ctrl-alt-test.fr/"],
    ["Cubicle", 1, "https://cubicle.fi/"],
    ["cupe", 1, "https://demozoo.org/sceners/15276/"],
    ["CyberCat", 1, "https://www.pouet.net/groups.php?which=12314"],
    ["DaTucker", 1, "https://demozoo.org/sceners/27099/"],
    ["DQN Electronics", 1, "http://tanasinn.info/wiki/DQN_ELECTRONICS"],
    ["Elix", 1, "https://www.pouet.net/groups.php?which=12309"],
    ["Faemiyah", 1, "https://faemiyah.fi/"],
    ["Field-FX", 1, "https://www.pouet.net/groups.php?which=15661"],
    ["Fizzer", 1, "https://www.pouet.net/groups.php?which=11641"],
    ["Focus Design", 1, "https://fd.untergrund.net/"],
    ["Fuel", 1, "https://fuel.wtf/"],
    ["Fulcrum", 1, "https://www.fulcrum-demo.org/"],
    ["Future Crew", 1, "https://www.pouet.net/groups.php?which=51"],
    ["Ghostown", 1, "https://www.pouet.net/groups.php?which=10931"],
    ["grz", 1, "https://www.onirom.fr/"],
    ["h0fmann", 1],
    ["halcy", 1, "https://halcy.de/"],
    ["Hornet", 1, "https://hornet.org/"],
    ["Illest", 1, "https://demozoo.org/groups/34815/"],
    ["Impure 1940", 1, "https://impure.nl/"],
    ["Ivory Labs", 1, "https://ivory.pumpuli.org/"],
    ["Jeenio", 1, "https://icosahedron.website/@jeenio"],
    ["Jumalauta", 1, "http://www.jumalauta.org/"],
    ["Kaltgetränkekabel", 1, "https://www.pouet.net/groups.php?which=11629"],
    ["kattywampus", 1],
    ["kb", 1, "https://www.kebby.org/"],
    ["las", 1, "https://demozoo.org/sceners/10046/"],
    ["lft", 1, "https://www.linusakesson.net/"],
    ["Loonies", 1, "https://www.loonies.dk/"],
    ["Lost Function", 1, "https://www.pouet.net/groups.php?which=11392"],
    ["madbr", 1],
    ["MadWizards", 1, "https://www.pouet.net/groups.php?which=810"],
    ["Malmen", 1, "https://malmen.org/"],
    ["Marvin Minsky", 1, "https://web.archive.org/web/20240508120550/https://web.media.mit.edu/~minsky/"],
    ["MedO", 1, "https://www.pouet.net/groups.php?which=10104"],
    ["melonDS", 1, "https://melonds.kuribo64.net/"],
    ["mfx", 1, "https://mfx.scene.org/"],
    ["mocoo", 1, "https://www.pouet.net/groups.php?which=15527"],
    ["Monad", 1, "https://monadgroup.github.io/"],
    ["Monsquaz", 1, "https://github.com/Monsquaz"],
    ["Nectarine", 1, "https://scenestream.net/demovibes/"],
    ["nobody", 1],
    ["nocash", 1, "https://problemkaputt.de/"],
    ["noisechanradio", 1],
    ["Northern Dragons", 1, "http://www.northerndragons.ca/"],
    ["nurupo staff", 1],
    ["Ohno!", 1, "https://www.pouet.net/groups.php?which=14095"],
    ["Overcoat", 1],
    ["Polarity", 1, "https://www.pouet.net/groups.php?which=14303"],
    ["Popsy Team", 1, "https://web.archive.org/web/20221209222038/https://popsyteam.org/"],
    ["Pungas De Villa Martelli", 1, "https://pungas.space/"],
    ["Razor 1911", 1, "https://www.razor1911.com/"],
    ["RbR", 1, "https://soundcloud.com/o0-rbr-0o"],
    ["Rene", 1],
    ["Riku55", 1, "https://demozoo.org/sceners/118943/"],
    ["Royal Forces", 1, "https://demozoo.org/groups/34834/"],
    ["satf", 1],
    ["SceneSat", 1, "https://scenesat.com/"],
    ["Shadowcat Systems", 1, "https://www.shadowcat.co.uk/"],
    ["Shitfaced Clowns", 1, "https://www.pouet.net/groups.php?which=4843"],
    ["SounDemoN", 1, "https://demozoo.org/sceners/3081/"],
    ["Speckdrumm", 1, "https://www.speckdrumm.org/"],
    ["Straylight", 1, "https://www.pouet.net/groups.php?which=10912"],
    ["superogue", 1, "https://demozoo.org/sceners/617/"],
    ["Synesthetics", 1, "https://www.pouet.net/groups.php?which=4294"],
    ["SystemK", 1, "https://www.pouet.net/groups.php?which=4057"],
    ["TBC", 1, "https://www.pouet.net/groups.php?which=1623"],
    ["The Obsessed Maniacs", 1, "https://www.pouet.net/groups.php?which=570"],
    ["The Royal Elite Ninjas", 1, "https://web.archive.org/web/20141216062102/http://kellari.ws/ninjas/"],
    ["Top Right Bottom Left", 1, "https://trbl.at/"],
    ["TRiP", 1, "https://web.archive.org/web/19980709192529/http://sdc.wtm.tudelft.nl/trip/"],
    ["ubik", 1, "https://demozoo.org/sceners/116307/"],
    ["Unstable Label", 1, "https://scenestream.net/demovibes/label/11/"],
    ["Urs", 1, "https://www.pouet.net/groups.php?which=11304"],
    ["Virgill", 1, "https://soundcloud.com/virgill"],
    ["virt", 1, "https://virt.bandcamp.com/"],
    ["vrtx", 1, "https://www.pouet.net/groups.php?which=11653"],
    ["WAHa_06x36", 1, "https://wakaba.c3.cx/"],
    ["WIRED", 1, "https://www.pouet.net/groups.php?which=15951"],
    ["wlf", 1, "https://demozoo.org/sceners/3068/"],
    ["wrl's friend alex", 1],
    ["xaimus", 1, "https://demozoo.org/sceners/18244/"],
    ["XAYAX", 1, "https://xayax.net/"],
    ["Xylem", 1, "https://web.archive.org/web/19990219124821/http://negge.campus.vt.edu/xylem/"],
    ["Yogurtbox", 1],
    ["Youth Uprising", 1, "https://web.archive.org/web/20070819105344/http://thygrion.untergrund.net/"],
];
