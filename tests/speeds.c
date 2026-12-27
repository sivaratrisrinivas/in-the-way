// Optional native control experiment. Only the desired speed changes.
#include <stdio.h>
#include "../sim/model.c"

int main(void) {
  double moderate = 0;
  for (int v = 1; v <= 8; v++) {
    speed = v;
    reset(10, 10, 1.2, 138);
    spawn();
    while (tick < 40000 && remaining)
      step();
    printf("%d m/s   %.3f s   %d inside\n", v, tick * DT, remaining);
    if (remaining || population() != 200)
      return 1;
    if (v == 2)
      moderate = tick * DT;
  }
  return tick * DT > moderate ? 0 : 1;
}
