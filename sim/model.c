// SI units. Door centre is (0,0), positive y points into the room.
#define N 256
#define MAX_SOLIDS 32
#define DT .002
#define sqrt __builtin_sqrt
#define abs __builtin_fabs
typedef struct {
  double x, y, u, v, r, pressure, ax, ay, force;
  int next;
} Person;
typedef struct {
  double x, y, dx, dy, inv, r;
} Solid;
static Person people[N];
static Solid solids[MAX_SOLIDS];
static int count, remaining, tick, nSolids;
static double width, depth, door;
static const double A = 4500, B = .035, K = 120000, F = 5000000, diam = .42, goal = .15;
static double speed = 8;
static unsigned rng;
static double rand01(void) {
  rng = rng * 1664525u + 1013904223u;
  return rng / 4294967296.;
}
static double clamp(double a, double lo, double hi) { return a < lo ? lo : a > hi ? hi : a; }
// Repeated squaring approximation to exp for the short-range repulsion.
static double repulsion(double z) {
  double a = 1 + clamp(z, -10, 3) / 1024;
  for (int k = 0; k < 10; k++)
    a *= a;
  return A * a;
}
void reset(double w, double h, double opening, unsigned seed) {
  width = w;
  depth = h;
  door = opening;
  nSolids = remaining = count = tick = 0;
  rng = seed;
}
void solid(double x, double y, double x2, double y2, double r) {
  double dx = x2 - x, dy = y2 - y, l = dx * dx + dy * dy;
  solids[nSolids++] = (Solid){x, y, dx, dy, l ? 1 / l : 0, r};
}
// Obstacles that intersect the staging area displace only the affected starts.
static int clear(double x, double y, int self, int dense) {
  if (abs(x) > width * .5 - .25 || y < (dense ? .75 : 2.3) || y > depth - .25)
    return 0;
  for (int k = 0; k < nSolids; k++) {
    Solid s = solids[k];
    double a = x - s.x, b = y - s.y;
    double t = clamp((a * s.dx + b * s.dy) * s.inv, 0, 1);
    a -= t * s.dx;
    b -= t * s.dy;
    if (a * a + b * b < (s.r + .24) * (s.r + .24))
      return 0;
  }
  for (int k = 0; k < count; k++) {
    if (k == self)
      continue;
    double a = x - people[k].x, b = y - people[k].y;
    if (a * a + b * b < (dense ? .40 * .40 : .46 * .46))
      return 0;
  }
  return 1;
}
void spawn(void) {
  // Random sequential placement with shoulder clearance. Generate the
  // same staging crowd first, then move only starts covered by a solid.
  int total = nSolids;
  nSolids = 0;
  for (int i = 0; i < 200; i++) {
    for (int j = 0; j < 12000; j++) {
      double x = (rand01() - .5) * width, y = 2.3 + rand01() * (depth - 2.5);
      if (clear(x, y, i, j >= 4000)) {
        people[count++] = (Person){x, y, 0, 0, diam * (.45 + .1 * rand01())};
        break;
      }
    }
  }
  nSolids = total;
  for (int i = 0; i < count; i++) {
    Person *p = people + i;
    if (clear(p->x, p->y, i, 0))
      continue;
    for (int j = 0; j < 12000; j++) {
      double x = (rand01() - .5) * width, lower = j < 4000 ? 1.9 : .75;
      double y = lower + rand01() * (depth - (j < 4000 ? 2.1 : 1));
      if (clear(x, y, i, j >= 4000)) {
        p->x = x;
        p->y = y;
        break;
      }
      if (j == 11999) {
        count = 0;
        return;
      }
    }
  }
  remaining = count;
}
static void wall(Person *p, double x, double y, double radius) {
  double d2 = x * x + y * y, r = p->r + radius;
  if (d2 > (r + .28) * (r + .28))
    return;
  double d = sqrt(d2) + 1e-12, z = r - d;
  double normal = repulsion(z / B);
  x /= d;
  y /= d;
  if (z > 0) {
    normal += K * z;
    double drag = clamp(F * z, 0, 32000) * (p->v * x - p->u * y);
    p->ax += y * drag;
    p->ay -= x * drag;
  }
  p->ax += normal * x;
  p->ay += normal * y;
  p->force += normal;
}
int step(void) {
  int head[400];
  for (int i = 0; i < 400; i++)
    head[i] = -1;
  for (int i = 0; i < count; i++) {
    Person *p = &people[i];
    if (p->y < 0)
      continue;
    double dx = -p->x, dy = -p->y - goal;
    // Steer along flat baffles towards a free end when the door is behind one.
    for (int k = 0; k < nSolids; k++) {
      Solid s = solids[k];
      if (!s.inv)
        continue;
      double x = p->x - s.x, y = p->y - s.y;
      double t = (x * s.dx + y * s.dy) * s.inv;
      double cross = y * s.dx - x * s.dy;
      double opposite = s.x * s.dy - (s.y + goal) * s.dx;
      if (t < -(.27 + s.r) * sqrt(s.inv) || t > 1 + (.27 + s.r) * sqrt(s.inv) ||
          cross * cross * s.inv > 1.44 || cross * opposite >= 0)
        continue;
      // Prefer the shorter complete detour, not necessarily the nearest
      // tip (which could send someone backwards along a divider).
      double margin = (.35 + s.r) * sqrt(s.inv);
      double best = 1e9;
      for (int end = 0; end <= 1; end++) {
        double u = end ? 1 + margin : -margin;
        double a = s.x + u * s.dx, b = s.y + u * s.dy;
        if (abs(a) > width * .5 - .18 || b > depth - .18 || b < 0)
          continue;
        double dist = sqrt(a * a + b * b) + sqrt((a - p->x) * (a - p->x) + (b - p->y) * (b - p->y));
        if (dist < best) {
          best = dist;
          dx = a - p->x;
          dy = b - p->y;
        }
      }
    }
    double scale = speed / sqrt(dx * dx + dy * dy);
    p->ax = 160 * (scale * dx - p->u);
    p->ay = 160 * (scale * dy - p->v);
    p->force = 0;
    wall(p, p->x - clamp(p->x, -width, -door * .5), p->y, 0);
    wall(p, p->x - clamp(p->x, door * .5, width), p->y, 0);
    wall(p, p->x + .5 * width, 0, 0);
    wall(p, p->x - .5 * width, 0, 0);
    wall(p, 0, p->y - depth, 0);
    for (int k = 0; k < nSolids; k++) {
      Solid s = solids[k];
      double x = p->x - s.x, y = p->y - s.y;
      double t = clamp((x * s.dx + y * s.dy) * s.inv, 0, 1);
      x -= t * s.dx;
      y -= t * s.dy;
      wall(p, x, y, s.r);
    }
    // A one-metre cell covers the full 0.75 m interaction cutoff.
    int cell = (int)(p->x + 10) + 20 * ((int)p->y + 1);
    for (int row = cell - 20; row <= cell + 20; row += 20)
      for (int c = row - 1; c <= row + 1; c++)
        for (int j = head[c]; j >= 0; j = people[j].next) {
          Person *q = &people[j];
          double x = p->x - q->x, y = p->y - q->y, d2 = x * x + y * y;
          if (d2 > .5625)
            continue;
          double d = sqrt(d2) + 1e-12, z = p->r + q->r - d;
          // Helbing-Farkas-Vicsek normal repulsion, compression and sliding
          // friction. Limit damping to keep explicit velocity steps bounded.
          double normal = repulsion(z / B), drag = 0;
          x /= d;
          y /= d;
          if (z > 0) {
            normal += K * z;
            drag = clamp(F * z, 0, 16000) * ((q->v - p->v) * x - (q->u - p->u) * y);
          }
          double fx = normal * x - drag * y, fy = normal * y + drag * x;
          p->ax += fx;
          p->ay += fy;
          p->force += normal;
          q->ax -= fx;
          q->ay -= fy;
          q->force += normal;
        }
    p->next = head[cell];
    head[cell] = i;
  }
  for (int i = 0; i < count; i++) {
    Person *p = &people[i];
    if (p->y < 0)
      continue;
    p->pressure += .02 * (p->force - p->pressure);
    p->u += DT * p->ax / 80;
    p->v += DT * p->ay / 80;
    p->x += DT * p->u;
    p->y += DT * p->v;
    // Crossing the aperture, never the surrounding wall, is the finish.
    if (p->y < 0 && abs(p->x) < door * .5)
      remaining--;
    else if (p->y < 0) {
      p->y = .001;
      p->v = 0;
    }
  }
  tick++;
  return remaining;
}

Person *state(void) { return people; }
int population(void) { return count; }
