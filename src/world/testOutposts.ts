import { dwarfForge } from './dwarfForge';
import { huntersCamp } from './huntersCamp';
import { lastWatch } from './lastWatch';
import { minersPost } from './minersPost';
import { oldChapel } from './oldChapel';
import { riverDock } from './riverDock';
import { ROOMS } from './rooms';

// (For the tests only.)
export const OUTPOSTS = [[ROOMS[0], huntersCamp], [ROOMS[1], minersPost], [ROOMS[2], oldChapel], [ROOMS[3], riverDock], [ROOMS[4], dwarfForge], [ROOMS[5], lastWatch]] as const;
export const SEEDS = [1, 2, 3, 77, 1234, 99991];
