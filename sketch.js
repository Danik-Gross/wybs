let prts = [];
let paletteShift = 0;
let dynMode = 0;
let dynWeights = {};
let palettes = [];
let glazModes = ["pull", "push", "swirl"];
let glazIndex = 0;

function setup() {
  createCanvas(windowWidth, windowHeight);
  background(0);
  definePalettes();
  setDynWeights("soft"); // стартовый режим
  spawnPopulation();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function touchStarted() {
  paletteShift = (paletteShift + 1) % palettes.length;
  let modes = ["soft", "turbulent", "aggressive", "vortex"];
  dynMode = (dynMode + 1) % modes.length;
  setDynWeights(modes[dynMode]);

  // переключение режима GLAZ
  glazIndex = (glazIndex + 1) % glazModes.length;

  for (let p of prts) {
    p.targetWeights = Object.assign({}, dynWeights);
    p.glazMode = glazModes[glazIndex];
  }
}

function draw() {
  background(0, 40);

  for (let i = prts.length - 1; i >= 0; i--) {
    let p = prts[i];
    p.update();
    p.interact(prts);
    p.drw();

    if (p.dead) {
      prts.splice(i, 1);
      prts.push(new Part(random(width), random(height), random(3, 8)));
    }
  }
}

function spawnPopulation() {
  prts = [];
  let n = int(random(80, 120));
  for (let i = 0; i < n; i++) {
    prts.push(new Part(random(width), random(height), random(3, 12)));
  }
}

function definePalettes() {
  palettes = [
    [color(50, 100, 200), color(200, 150, 250)], // холодный
    [color(200, 80, 80), color(255, 220, 120)],  // огненный
    [color(80, 200, 120), color(20, 80, 200)],   // морской
    [color(180, 120, 255), color(255, 200, 255)],// эфирный
    [color(255, 180, 0), color(255, 80, 200)],   // солнечный
    [color(100, 255, 200), color(0, 150, 255)],  // аквамариновый
    [color(255, 255, 180), color(200, 100, 50)]  // песочный
  ];
}

function setDynWeights(mode) {
  if (mode === "soft") {
    dynWeights = { ISO: 0.5, GYDRA: 0.2, NEYRO: 0.1, MIXER: 0.2 };
  } else if (mode === "turbulent") {
    dynWeights = { ISO: 0.2, GYDRA: 0.5, NEYRO: 0.1, MIXER: 0.2 };
  } else if (mode === "aggressive") {
    dynWeights = { ISO: 0.1, GYDRA: 0.2, NEYRO: 0.5, MIXER: 0.2 };
  } else if (mode === "vortex") {
    dynWeights = { ISO: 0.2, GYDRA: 0.2, NEYRO: 0.1, MIXER: 0.5 };
  }
}

class Part {
  constructor(x, y, ra) {
    this.x = x;
    this.y = y;
    this.ra = ra;
    this.vel = p5.Vector.random2D().mult(random(0.5, 2));
    this.angle = random(TWO_PI);
    this.theta = random(TWO_PI);
    this.growthRate = random(0.02, 0.05);
    this.maxSize = random(40, 80);
    this.dead = false;
    this.phase = random(TWO_PI);
    this.life = int(random(300, 600));
    this.currentWeights = Object.assign({}, dynWeights);
    this.targetWeights = Object.assign({}, dynWeights);
    this.glazMode = glazModes[glazIndex];
  }

  drw() {
    let t = map(this.ra, 0, this.maxSize, 0, 1);
    let c1 = palettes[paletteShift][0];
    let c2 = palettes[paletteShift][1];
    let col = lerpColor(c1, c2, t);

    let pulse = sin(millis() / 600 + this.phase) * 0.5 + 0.5;
    let alpha = map(pulse, 0, 1, 80, 220);

    // хроматические аберрации — три смещённых канала
    noFill();
    stroke(red(col), 0, 0, alpha);
    ellipse(this.x + 2, this.y, this.ra);
    stroke(0, green(col), 0, alpha);
    ellipse(this.x - 2, this.y, this.ra);
    stroke(0, 0, blue(col), alpha);
    ellipse(this.x, this.y + 2, this.ra);

    // основной слой
    noStroke();
    fill(red(col), green(col), blue(col), alpha);
    ellipse(this.x, this.y, this.ra);

    // ореол
    stroke(red(col), green(col), blue(col), 120);
    noFill();
    ellipse(this.x, this.y, this.ra * 1.3);
  }

  update() {
    this.ra += this.growthRate;
    this.life--;

    if (this.ra >= this.maxSize || this.life <= 0) {
      this.ra *= 0.95;
      if (this.ra < 2) this.dead = true;
    }

    for (let key in this.currentWeights) {
      this.currentWeights[key] = lerp(this.currentWeights[key], this.targetWeights[key], 0.02);
    }

    let isoForce = createVector(cos(this.theta) * 0.01, sin(this.theta) * 0.01).mult(this.currentWeights.ISO);
    let gydraForce = createVector(
      noise(this.x * 0.01, frameCount * 0.01) - 0.5,
      noise(this.y * 0.01, frameCount * 0.01) - 0.5
    ).mult(2 * this.currentWeights.GYDRA);
    let neyroForce = createVector(0, 0);
    if (random() < 0.02) {
      neyroForce = p5.Vector.random2D().mult(random(2, 5) * this.currentWeights.NEYRO);
    }

    let target = createVector(mouseX, mouseY);
    let pos = createVector(this.x, this.y);
    let dir = p5.Vector.sub(target, pos);
    let dist = dir.mag();
    let mixerForce = createVector(0, 0);
    if (dist < 200) {
      dir.normalize();
      mixerForce = createVector(-dir.y, dir.x).mult(0.5 * this.currentWeights.MIXER);
    }

    // GLAZ: разные режимы воздействия указателя
    let glazForce = createVector(0, 0);
    if (dist < 250) {
      dir.normalize();
      if (this.glazMode === "pull") {
        glazForce = dir.mult(0.3);
      } else if (this.glazMode === "push") {
        glazForce = dir.mult(-0.3);
      } else if (this.glazMode === "swirl") {
        glazForce = createVector(-dir.y, dir.x).mult(0.4);
      }
    }

    this.vel.add(isoForce).add(gydraForce).add(neyroForce).add(mixerForce).add(glazForce);

    if (dist > 1) {
      dir.normalize();
      let strength = 15 / (dist + 100);
      this.vel.add(dir.mult(strength));
    }

    this.vel.mult(0.97);
    this.x += this.vel.x;
    this.y += this.vel.y;
    this.theta += 0.02;
  }

  interact(others) {
    for (let o of others) {
      if (o === this) continue;
      let d = dist(this.x, this.y, o.x, o.y);
      if (d < 40) {
        let angle = atan2(this.y - o.y, this.x - o.x);
        this.vel.add(createVector(cos(angle), sin(angle)).mult(0.2));
      }
      if (d < 60 && random() < 0.01) {
        this.phase = (this.phase + o.phase) / 2;
      }
    }
  }
}
