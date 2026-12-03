export type UnlockSource='legacy'|'client_claim'|'server_verified';
export interface UnlockInput {achievement_id:string;unlocked_at:number;source:Exclude<UnlockSource,'server_verified'>}
export interface RankingEntry {rank:number;display_name:string;points:number;count:number;is_me:boolean}
export interface AchievementStat {achievement_id:string;unlocked:number;players:number;rate:number}
export type ShapeId='circle'|'triangle'|'square'|'star'|'heart'|'x'|'diamond'|'pentagon'|'hexagon'|'plus'|'minus'|'equals'|'notEqual'|'doubleCircle'|'heptagon'|'octagon'|'decagon'|'rectangle'|'parallelogram'|'semicircle'|'ellipse'|'divide'|'greater'|'less'|'approximately'|'percentSign'|'rootSign'|'integral'|'summation'|'union'|'intersection'|'emptySet'|'leftParen'|'rightParen'|'hashtag'|'atSign';
export interface LocalProgress {walkWidths:number;tapCount:number;activeMs:number;reloadCount:number;regions:number;cornersMask:number;cardinals:number;directions:number;shapes:ShapeId[];lastVisitDay:string}
export interface DrawingPoint {x:number;y:number}
export interface GlyphTemplate {ids:string[];strokes:DrawingPoint[][]}
export interface LocalSave {version:1;unlocked:Record<string,number>;retiredUnlocked?:Record<string,number>;settings:{reduceMotion:boolean};preferences?:{sound:boolean;favorites:string[];order:string};visits:number;progress:LocalProgress}
// Explicit compile-time contract for new API boundaries; original game stays JS.
import validation=require('../lib/validation.js');
const name:string=validation.displayName('名無し');
const batch:Array<{achievement_id:string;unlocked_at:string;source:string}>=validation.unlockBatch({unlocks:[]});
void name;void batch;
