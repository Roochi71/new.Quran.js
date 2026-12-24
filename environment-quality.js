// Add-on for Three.js r160. Visual quality only.
// Does not change the model geometry, camera, Quran, UI or audio.
import * as THREE from 'three';

export const ENVIRONMENT_SETTINGS = {
  sunColor: 0xffedcf,
  sunIntensity: 2.4,
  skyLightColor: 0xcde7ff,
  groundLightColor: 0xc8a780,
  skyLightIntensity: 0.58,
  shadowNormalBias: 0.00045, // relative to normalized model size
  shadowBias: -0.00008,
  enableSky: true,
  microSurface: true,
  microSurfaceStrength: 1,
  stoneTint: 0xf0e9de,
  textureSize: 512
};

const CLAMP = THREE.MathUtils.clamp;
const LERP = THREE.MathUtils.lerp;
const smooth = (t) => t * t * (3 - 2 * t);

function hash(x, y, seed = 0) {
  let n = Math.imul(x + seed * 173, 374761393) +
          Math.imul(y + seed * 97, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

// Periodic noise: maps tile seamlessly across ordinary mesh UVs.
function noise(u, v, frequencyX, frequencyY, seed = 0) {
  const x = u * frequencyX;
  const y = v * frequencyY;
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const ax = smooth(x - x0), ay = smooth(y - y0);
  const mod = (n, f) => ((n % f) + f) % f;
  const sample = (i, j) => hash(mod(i, frequencyX), mod(j, frequencyY), seed);
  return LERP(
    LERP(sample(x0, y0), sample(x0 + 1, y0), ax),
    LERP(sample(x0, y0 + 1), sample(x0 + 1, y0 + 1), ax),
    ay
  );
}

function canvasImage(width, height, pixel) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const data = ctx.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const color = pixel(x / width, y / height);
      const i = (y * width + x) * 4;
      data.data[i] = color[0];
      data.data[i + 1] = color[1];
      data.data[i + 2] = color[2];
      data.data[i + 3] = 255;
    }
  }
  ctx.putImageData(data, 0, 0);
  return canvas;
}

function makeSky(renderer, mobile) {
  const width = mobile ? 256 : 1024;
  const height = width / 2;
  const image = canvasImage(width, height, (u, v) => {
    // A lightly hazy daytime sky. Existing HDR lighting stays unchanged.
    const above = v < 0.5;
    const elevation = above ? 1 - 2 * v : 2 * v - 1;
    const horizon = [235, 231, 214];
    const destination = above ? [64, 150, 211] : [147, 139, 126];
    const t = above ? Math.pow(elevation, 0.55) : Math.pow(elevation, 0.65);
    const base = horizon.map((c, i) => LERP(c, destination[i], t));
    if (!above) return base;
    // Broad, low contrast cloud shapes; limit them away from the poles.
    const cloudNoise = 0.61 * noise(u, v, 12, 8, 11) +
      0.27 * noise(u, v, 24, 16, 23) +
      0.12 * noise(u, v, 48, 32, 31);
    const band = Math.sin(Math.PI * elevation);
    const opacity = smooth(CLAMP((cloudNoise - 0.53) * 3.0, 0, 1)) * band * 0.70;
    return base.map((c, i) => LERP(c, [246, 244, 237][i], opacity));
  });
  if (!image) return null;
  const texture = new THREE.CanvasTexture(image);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

function surfaceType(name) {
  const n = name.toLowerCase().replace(/[_\-]/g, ' ');
  // Exclusions come first: do not alter delicate, emissive or vegetation surfaces.
  if (/quran|koran|mas.?haf|book|page|paper|\btext\b|calligr|arabic|script|glass|window pane|water|leaf|leaves|foliage|tree|grass|plant|flower|skin|light|lamp|emiss|sky|cloud|curtain|transparent|decal/.test(n)) return 'skip';
  if (/gold|brass|bronze|copper|chrome|steel|iron|metal/.test(n)) return 'metal';
  if (/marble|mermer|onyx|granite|ceramic|porcelain|tile|mosaic|ka[şs]i|faience|glaze/.test(n)) return 'polished';
  if (/wood|timber|walnut|oak|ah[şs]ap|veneer|teak|cedar/.test(n)) return 'wood';
  if (/carpet|rug|fabric|cloth|textile|hal[ıi]|wool|velvet/.test(n)) return 'fabric';
  if (/stone|sandstone|limestone|brick|mortar|concrete|plaster|stucco|wall|column|pillar|arch|ceiling|floor|pavement|cladding|ta[şs]|s[ıi]va/.test(n)) return 'stone';
  return 'unknown';
}

const PROFILES = {
  stone:    { roughness: [0.62, 0.95], repeat: 3, bump: 0.00022, env: 0.83 },
  polished: { roughness: [0.22, 0.52], repeat: 4, bump: 0.000035, env: 1.07 },
  wood:     { roughness: [0.38, 0.80], repeat: 2, bump: 0.00015, env: 0.90 },
  fabric:   { roughness: [0.77, 1.00], repeat: 6, bump: 0.00012, env: 0.66 },
  metal:    { roughness: [0.25, 0.72], repeat: 3, bump: 0.00002, env: 1.10 },
  unknown:  { roughness: [0.30, 0.95], repeat: 3, bump: 0.00005, env: 0.93 }
};

function generateSurfaceMaps(kind, renderer, mobile) {
  const profile = PROFILES[kind];
  const size = mobile ? 256 : ENVIRONMENT_SETTINGS.textureSize;
  const seed = { stone: 7, polished: 11, wood: 19, fabric: 29, metal: 37, unknown: 53 }[kind];
  const image = canvasImage(size, size, (u, v) => {
    let coarse, fine;
    if (kind === 'wood') {
      coarse = noise(u, v, 68, 6, seed);
      fine = noise(u, v, 176, 18, seed + 2);
    } else if (kind === 'fabric') {
      const warp = Math.sin(u * Math.PI * 2 * 72);
      const weft = Math.sin(v * Math.PI * 2 * 72);
      coarse = 0.5 + 0.22 * warp * weft;
      fine = noise(u, v, 96, 96, seed + 2);
    } else if (kind === 'metal') {
      coarse = noise(u, v, 110, 7, seed);
      fine = noise(u, v, 160, 12, seed + 2);
    } else {
      coarse = noise(u, v, 24, 24, seed);
      fine = noise(u, v, 112, 112, seed + 2);
    }
    const height = CLAMP(0.5 + (coarse - 0.5) * 0.36 + (fine - 0.5) * 0.28, 0, 1);
    const value = Math.round(height * 255);
    return [value, value, value];
  });
  if (!image) return null;
  const heightTexture = new THREE.CanvasTexture(image);
  // Bump data is linear, not sRGB.
  heightTexture.colorSpace = THREE.NoColorSpace;
  heightTexture.wrapS = heightTexture.wrapT = THREE.RepeatWrapping;
  heightTexture.repeat.setScalar(profile.repeat);
  heightTexture.magFilter = THREE.LinearFilter;
  heightTexture.minFilter = THREE.LinearMipmapLinearFilter;
  heightTexture.anisotropy = Math.max(1, Math.min(renderer.capabilities.getMaxAnisotropy(), mobile ? 4 : 8));
  heightTexture.generateMipmaps = true;
  return heightTexture;
}

function materialList(mesh) {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

function isSensitiveMesh(mesh, model) {
  let o = mesh;
  while (o && o !== model) {
    if (/interactive.quran|mas.?haf|quran|koran|book|page|paper|script|calligraph/i.test(o.name || '')) return true;
    o = o.parent;
  }
  return false;
}

function isSafeOpaquePBR(mat) {
  return mat && (mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial) &&
    !mat.transparent && mat.opacity >= 0.999 && !mat.alphaMap &&
    !(mat.alphaTest > 0) && !(mat.transmission > 0) &&
    !(mat.emissiveMap || (mat.emissive && mat.emissiveIntensity > 0 &&
      Math.max(mat.emissive.r, mat.emissive.g, mat.emissive.b) > 0.02));
}

function improveMaterials(model, renderer, mobile, protectedMeshes) {
  const protectedSet = new Set(protectedMeshes || []);
  const protectedMaterials = new Set();
  const usage = new Map();

  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    if (protectedSet.has(mesh) || isSensitiveMesh(mesh, model)) {
      materialList(mesh).forEach(mat => protectedMaterials.add(mat));
      return;
    }
    for (const mat of materialList(mesh)) {
      if (!mat) continue;
      let info = usage.get(mat);
      if (!info) {
        info = { names: [], allHaveUV: true };
        usage.set(mat, info);
      }
      info.names.push(mesh.name || '');
      info.allHaveUV &&= Boolean(mesh.geometry?.attributes?.uv);
    }
  });

  // A cache per model. These generated maps are released by the original
  // model-disposal logic, so a later dropped GLB gets its own maps.
  const generated = new Map();
  let materialCount = 0;
  let bumpCount = 0;

  for (const [mat, info] of usage) {
    if (protectedMaterials.has(mat) || !isSafeOpaquePBR(mat)) continue;

    // Material name is more specific than a mesh name. In ambiguous cases,
    // use the least invasive profile, never overwrite a mapped material.
    let kind = surfaceType(mat.name || '');
    if (info.names.some(name => surfaceType(name) === 'skip')) continue;
    if (kind === 'unknown') {
      const meshTypes = new Set(info.names.map(surfaceType).filter(t => t !== 'unknown'));
      if (meshTypes.has('skip')) continue;
      if (meshTypes.size === 1) kind = [...meshTypes][0];
    }
    if (kind === 'skip') continue;
    if (kind === 'unknown' && mat.metalness > 0.65) kind = 'metal';
    const profile = PROFILES[kind];

    // A subtle boost to colored tile and fabric, in linear space.
    // Neutral stone stays neutral. Reader pages and UI are separate.
    const compile = mat.onBeforeCompile;
    const key = mat.customProgramCacheKey();
    mat.customProgramCacheKey = () => key + '|mosque-color-v1';
    mat.onBeforeCompile = function(shader, renderer) {
      compile.call(this, shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float mosqueLuma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        diffuseColor.rgb = max(vec3(0.0), mix(vec3(mosqueLuma), diffuseColor.rgb, 1.13));`
      );
    };

    // Keep the GLB's original albedo, normal, AO, and other texture maps.
    // Only refine existing texture sampling, safely respecting compressed maps.
    for (const value of Object.values(mat)) {
      if (!value?.isTexture) continue;
      if (value.isCompressedTexture && (value.mipmaps?.length || 0) <= 1) {
        value.generateMipmaps = false;
        value.minFilter = THREE.LinearFilter;
      }
      value.anisotropy = Math.max(1, Math.min(renderer.capabilities.getMaxAnisotropy(), mobile ? 4 : 16));
      value.needsUpdate = true;
    }

    mat.envMapIntensity = profile.env;
    if (!mat.roughnessMap) {
      if (kind !== 'unknown') {
        const bounded = CLAMP(mat.roughness, ...profile.roughness);
        mat.roughness = LERP(mat.roughness, bounded, 0.68);
      } else if (mat.roughness < 0.12 && mat.metalness < 0.2) {
        mat.roughness = LERP(mat.roughness, 0.23, 0.4);
      }
    }

    // A touch of natural warmth on pure-white, untextured masonry only.
    if (kind === 'stone' && !mat.map && mat.color && mat.metalness < 0.1 &&
        Math.min(mat.color.r, mat.color.g, mat.color.b) > 0.82 &&
        Math.max(mat.color.r, mat.color.g, mat.color.b) -
          Math.min(mat.color.r, mat.color.g, mat.color.b) < 0.08) {
      mat.color.lerp(new THREE.Color(ENVIRONMENT_SETTINGS.stoneTint), 0.24);
    }

    // Hand-authored texture detail is always preferred. If the flat surface
    // has neither normal nor bump/displacement maps, add fine procedural relief.
    // For unnamed surfaces, only untextured, matte, nonmetal surfaces qualify.
    const canAddBump = ENVIRONMENT_SETTINGS.microSurface &&
      info.allHaveUV && !mat.normalMap && !mat.bumpMap && !mat.displacementMap &&
      (kind !== 'unknown' || (!mat.map && mat.metalness < 0.15 && mat.roughness > 0.55));
    if (canAddBump) {
      if (!generated.has(kind)) generated.set(kind, generateSurfaceMaps(kind, renderer, mobile));
      const texture = generated.get(kind);
      if (texture) {
        mat.bumpMap = texture;
        mat.bumpScale = profile.bump * ENVIRONMENT_SETTINGS.microSurfaceStrength;
        bumpCount++;
      }
    }

    mat.needsUpdate = true;
    materialCount++;
  }

  return { materialCount, bumpCount };
}

function fitDirectionalShadows(scene, sun, renderer, model, mobile, lowMemory) {
  const box = new THREE.Box3().setFromObject(model);
  if (box.isEmpty()) return;
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const extent = Math.max(size.x, size.y, size.z, 0.001);
  const direction = sun.position.clone().sub(sun.target.position).normalize();
  if (direction.lengthSq() < 0.1) direction.set(0.55, 0.8, 0.55).normalize();

  // Preserve the original light direction while centering its shadow volume
  // around the entire model. Tight fitting creates much sharper contact detail.
  sun.target.position.copy(center);
  if (!sun.target.parent) scene.add(sun.target);
  sun.position.copy(center).addScaledVector(direction, extent * 5);
  sun.target.updateMatrixWorld(true);
  sun.updateMatrixWorld(true);

  sun.shadow.updateMatrices(sun);
  const local = new THREE.Box3();
  for (const x of [box.min.x, box.max.x]) {
    for (const y of [box.min.y, box.max.y]) {
      for (const z of [box.min.z, box.max.z]) {
        local.expandByPoint(new THREE.Vector3(x, y, z)
          .applyMatrix4(sun.shadow.camera.matrixWorldInverse));
      }
    }
  }
  const margin = extent * 0.07;
  const shadowCamera = sun.shadow.camera;
  shadowCamera.left = local.min.x - margin;
  shadowCamera.right = local.max.x + margin;
  shadowCamera.bottom = local.min.y - margin;
  shadowCamera.top = local.max.y + margin;
  shadowCamera.near = Math.max(0.001, -local.max.z - margin);
  shadowCamera.far = Math.max(shadowCamera.near + 0.01, -local.min.z + margin);
  shadowCamera.updateProjectionMatrix();

  const resolution = Math.min(lowMemory ? 1024 : mobile ? 2048 : 4096, renderer.capabilities.maxTextureSize);
  if (sun.shadow.mapSize.x !== resolution || sun.shadow.mapSize.y !== resolution) {
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    sun.shadow.mapSize.set(resolution, resolution);
  }
  sun.shadow.bias = ENVIRONMENT_SETTINGS.shadowBias;
  sun.shadow.normalBias = extent * ENVIRONMENT_SETTINGS.shadowNormalBias;
  sun.shadow.needsUpdate = true;
}

export function installEnvironmentQuality({ renderer, scene, sun, getModel, getQuranMeshes, mobile = false, lowMemory = false }) {
  if (scene.userData.environmentQualityInstalled) return;
  scene.userData.environmentQualityInstalled = true;

  // No extra shadow-casting lights, postprocessing, or camera changes.
  sun.color.setHex(ENVIRONMENT_SETTINGS.sunColor);
  sun.intensity = ENVIRONMENT_SETTINGS.sunIntensity;
  const hemisphere = scene.children.find(child => child.isHemisphereLight);
  if (hemisphere) {
    hemisphere.color.setHex(ENVIRONMENT_SETTINGS.skyLightColor);
    hemisphere.groundColor.setHex(ENVIRONMENT_SETTINGS.groundLightColor);
    hemisphere.intensity = ENVIRONMENT_SETTINGS.skyLightIntensity;
  }
  let pendingSky = null;
  if (ENVIRONMENT_SETTINGS.enableSky && (!scene.background || scene.background.isColor)) {
    try {
      const sky = makeSky(renderer, mobile);
      pendingSky = sky;
    } catch (error) {
      console.warn('Environment quality: sky fallback.', error);
    }
  }

  // Original app.js is preserved. Observe model changes at the existing
  // scene's pre-render hook; the original load/animation/render loop stays intact.
  let previousModel = null;
  const originalBeforeRender = scene.onBeforeRender;
  scene.onBeforeRender = function (...args) {
    originalBeforeRender.apply(this, args);
    const model = getModel();
    if (!model || model === previousModel) return;
    previousModel = model;
    // Keep the original charcoal clear color until the first model frame.
    if (pendingSky) {
      if (!scene.background || scene.background.isColor) scene.background = pendingSky;
      else pendingSky.dispose();
      pendingSky = null;
    }
    try {
      model.updateWorldMatrix(true, true);
      const stats = improveMaterials(model, renderer, mobile, getQuranMeshes(model));
      fitDirectionalShadows(scene, sun, renderer, model, mobile, lowMemory);
      console.info('Environment quality enabled:', stats);
    } catch (error) {
      // The existing Quran application remains usable if enhancement fails.
      console.warn('Environment quality: using original scene settings.', error);
    }
  };
}