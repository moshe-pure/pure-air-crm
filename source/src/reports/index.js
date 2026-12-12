// Report builders per field-form type (Excel templates).
import { buildBsc, bscFileName, bscProblem } from './bsc.js';
import { buildHood, hoodFileName, hoodProblem } from './hood.js';
import { buildCleanroom, cleanroomFileName, cleanroomProblem } from './cleanroom.js';
import { buildLaminar, laminarFileName, laminarProblem } from './laminar.js';
import { buildAC, acFileName, acProblem } from './ac.js';
import { buildGB, gbFileName, gbProblem } from './gb.js';
import { buildCA, caFileName, caProblem } from './ca.js';

export const REPORTS = { '10-01': { build: buildBsc, name: bscFileName, problem: bscProblem }, '11-01': { build: buildHood, name: hoodFileName, problem: hoodProblem }, '08-01': { build: buildCleanroom, name: cleanroomFileName, problem: cleanroomProblem }, '09-01': { build: buildLaminar, name: laminarFileName, problem: laminarProblem }, 'AC': { build: buildAC, name: acFileName, problem: acProblem }, 'GB': { build: buildGB, name: gbFileName, problem: gbProblem }, 'CA': { build: buildCA, name: caFileName, problem: caProblem } };
