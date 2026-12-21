import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {mergeGeometries,mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {Brush,Evaluator,SUBTRACTION,ADDITION,INTERSECTION} from 'three-bvh-csg';
window.THREE={...T,RoundedBoxGeometry,UnrealBloomPass,mergeGeometries,mergeVertices,Brush,Evaluator,SUBTRACTION,ADDITION,INTERSECTION};
