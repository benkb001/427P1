"use strict";

//OBJ LOAD FROM:
//https://github.com/frenchtoast747/webgl-obj-loader?tab=readme-ov-file
import * as OBJ from 'webgl-obj-loader/dist/webgl-obj-loader.js';

let gl, programInfo;

const scene = {
  player: {
    position: [0, 0, 0],
    rotation: 0,
    radius: 2,
    speed: 0.4,
    rotationSpeed: 0.04,
    height: 8,
  },
  objects: [],
  ground: { size: 500 },
};

// Geometry arrays (twgl-compatible format from geometry.js)
const groundArrays = makeSquare();
const playerBaseArrays = makeCylinder(16, 8, 2);

// Override cylinder colors to blue for the player
const playerVertCount = playerBaseArrays.a_position.data.length / 3;
const blueColors = [];
for (let i = 0; i < playerVertCount; i++) {
  blueColors.push(0, 0, 1);
}
const playerArrays = {
  a_position: playerBaseArrays.a_position,
  a_color:    { numComponents: 3, data: blueColors },
  indices:    playerBaseArrays.indices,
};

// Mesh handles (bufferInfo + VAO), created in main()
let objectsToDraw;

const tree = {
  id: "tree",
  position: [30, 0, -40],
  radius: 10,
  trunkMesh: null,
  canopyMesh: null,
};

const barn = {
  id: "barn",
  position: [-40, 0, -20],
  radius: 18,
  mesh: null,
};

scene.objects.push(tree, barn);

// --- Input ---

const keysFramesHeld = {};
window.addEventListener("keydown", e => {
    let s = e.key.toLowerCase();
    if (!keysFramesHeld.hasOwnProperty(s)) {
      keysFramesHeld[s] = 0;
    }
    keysFramesHeld[s]++;
}); 

window.addEventListener("keyup",   e => {
  let s = e.key.toLowerCase();
  keysFramesHeld[s] = 0;
});

function switchLight(i) {
  let s = `L${i + 1}`;
  const btn = document.getElementById(s);
  btn.addEventListener('click', function() {
    lightWorldOnOff[i] = !lightWorldOnOff[i];
  });
}

for (let i = 0; i < 3; i++) {
  switchLight(i);
}


// --- Helpers ---

function forwardVector(rotation) {
  return [Math.sin(rotation), 0, Math.cos(rotation)];
}

function bufferInfoFromOBJ(meshPath) {
  return fetch(meshPath)
  .then(res => {
    return res.text(); 
  })
  .then(text => {
    const mesh = new OBJ.Mesh(text);
    console.log(mesh);
    const colorData = []; 
    const numFaces = mesh.vertices.length / 3;
    for (var i = 0; i < numFaces; i++) {
      colorData.push(0.666);
      colorData.push(0.666);
      colorData.push(0.666);
    }

    const textures = mesh.textures;
    while (textures.length < mesh.indices.length / 2) {
      textures.push(0);
    }

    const arrays = {
      a_position: {
        numComponents: 3,
        data: mesh.vertices
      },
      a_color: {
        numComponents: 3,
        // 0x3cb371 = mediumseagreen
        data: colorData
      },
      a_normal: {
        numComponents: 3,
        data: mesh.vertexNormals
      },
      a_texcoord: {
        numComponents: 2,
        data: textures
      },
      indices: mesh.indices
    };
    const formatted = twgl.createBufferInfoFromArrays(gl, arrays);
    return formatted;
  });
}

// --- Player Movement ---

function updatePlayer() {
  const p = scene.player;

  let forward = 0;
  if (keysFramesHeld.hasOwnProperty("s") && keysFramesHeld["s"] > 0) {
    forward -= 1;
  } 
  if (keysFramesHeld.hasOwnProperty("w") && keysFramesHeld["w"] > 0) {
    forward += 1;
  } 
  
  if (keysFramesHeld.hasOwnProperty("a") && keysFramesHeld["a"] > 0) {
    p.rotation += p.rotationSpeed; 
  } 
  if (keysFramesHeld.hasOwnProperty("d") && keysFramesHeld["d"] > 0) {
    p.rotation -= p.rotationSpeed;
  } 

  if (forward !== 0) {
    const dir = forwardVector(p.rotation);
    const nextPos = [
      p.position[0] + dir[0] * forward * p.speed,
      0,
      p.position[2] + dir[2] * forward * p.speed,
    ];

    const fieldHalfSize = scene.ground.size / 2;
    const maxX = fieldHalfSize - p.radius;
    const maxZ = fieldHalfSize - p.radius;
    nextPos[0] = Math.max(-maxX, Math.min(maxX, nextPos[0]));
    nextPos[2] = Math.max(-maxZ, Math.min(maxZ, nextPos[2]));

    if (!collides(nextPos, p.radius)) {
      p.position = nextPos;
    }
  }

  p.position[1] = 0;
  const fieldHalfSize = scene.ground.size / 2;
  const maxX = fieldHalfSize - p.radius;
  const maxZ = fieldHalfSize - p.radius;
  p.position[0] = Math.max(-maxX, Math.min(maxX, p.position[0]));
  p.position[2] = Math.max(-maxZ, Math.min(maxZ, p.position[2]));
}

function collides(pos, radius) {
  for (const obj of scene.objects) {
    const dx = pos[0] - obj.position[0];
    const dz = pos[2] - obj.position[2];
    if (Math.sqrt(dx * dx + dz * dz) < radius + obj.radius) {
      return true;
    }
  }
  return false;
}

// --- Camera ---

function computeCamera() {
  const p = scene.player;
  const f = forwardVector(p.rotation);

  const playerCenter = [p.position[0], p.height / 2, p.position[2]];
  const cameraPos = [
    playerCenter[0] - f[0] * 30,
    20,
    playerCenter[2] - f[2] * 30,
  ];

  return { position: cameraPos, target: playerCenter };
}

const lightWorldPositions = [
  [-10, 1, 3],
  [0, 3, 3],
  [10, 1, 3]
];

const lightWorldOnOff = [true, true, true];

// --- Initialization ---
async function main() {
  var canvas = document.querySelector("#canvas");
  gl = canvas.getContext("webgl2");
  if (!gl) {
    console.warn("no gl");
    return;
  } else {
    console.log("found gl");
  }
  
  let anneBufferInfo = await bufferInfoFromOBJ("anne.txt");
  let humanBufferInfo = await bufferInfoFromOBJ("human.txt");
  let fishBufferInfo = await bufferInfoFromOBJ("fish.txt");
  let playerBufferInfo = await bufferInfoFromOBJ("player.txt");

  var texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  
  // Fill the texture with a 1x1 blue pixel.
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
                new Uint8Array([0, 0, 255, 255]));
  
  // Asynchronously load an image
  var image = new Image();
  image.src = "metal.png";
  image.addEventListener('load', function() {
    // Now that the image has loaded make copy it to the texture.
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA,gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
  });

  let objects = [
    {
      bufferInfo: playerBufferInfo,
      uniforms: {
        u_color: [0.15, 0.15, 0.85, 1],
        u_texture: texture
      },
      translation: [0, 0, 0],
      scale: 1,
      fragmentShader: fragmentShaderSource
    },
    {
      bufferInfo: twgl.createBufferInfoFromArrays(gl, groundArrays),
      uniforms: {
        u_color: [0.25, 0.55, 0.15, 1]
      },
      translation: [0, 0, 0],
      scale: 1000,
      fragmentShader: fs3
    },
    {
      bufferInfo: anneBufferInfo, 
      uniforms: {
        u_color: [0.5, 0.5, 0.5, 1],
        u_texture: texture
      },
      translation: [-10, 3, 3],
      scale: 5,
      fragmentShader: fragmentShaderSource
    },
    {
      bufferInfo: humanBufferInfo, 
      uniforms: {
        u_color: [0.5, 0.5, 0.5, 1]
      },
      translation: [0, 3, 3],
      scale: 0.5,
      fragmentShader: fs2
    },
    {
      bufferInfo: fishBufferInfo, 
      uniforms: {
        u_color: [0.5, 0.5, 0.5, 1],
        u_texture: texture
      },
      translation: [10, 3, 3],
      scale: 5,
      fragmentShader: fragmentShaderSource
    }
  ];

  objectsToDraw = objects.map(data => {
    let programInfo = twgl.createProgramInfo(gl, [vertexShaderSource, data.fragmentShader]);
    return {
      bufferInfo: data.bufferInfo,
      vertexArray: twgl.createVAOFromBufferInfo(gl, programInfo, data.bufferInfo),
      uniforms: data.uniforms,
      translation: data.translation,
      scale: data.scale,
      rotation: [0, 0, 0],
      programInfo
    }
  });

  requestAnimationFrame(drawScene);

  // Draw the scene.
  function drawScene() {
    twgl.resizeCanvasToDisplaySize(gl.canvas);

    // Tell WebGL how to convert from clip space to pixels
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0.529, 0.808, 0.922, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    updatePlayer();

    let lightWorldCur = lightWorldPositions.map((arr, i) => {
      return lightWorldOnOff[i] ? arr : [0, -1000000, 0];
    });

    let u_lightWorldPositions = lightWorldCur.reduce((acc, cur) => {
      return [...acc, ...cur];
    });

    // ------ Draw the objects --------

    const cam = computeCamera();
    const view = m4.inverse(m4.lookAt(cam.position, cam.target, [0, 1, 0]));
    const proj = m4.perspective(
    Math.PI / 3, gl.canvas.width / gl.canvas.height, 0.1, 1000);
    const viewProj = m4.multiply(proj, view);
    objectsToDraw[0].translation = scene.player.position;
    objectsToDraw[0].rotation[1] = scene.player.rotation;

    const draw = function(object) {
      let world = m4.identity();
      const t = object.translation;
      const r = object.rotation;
      world = m4.translate(world, t[0], t[1], t[2]);
      world = m4.axisRotate(world, [1, 0, 0], r[0]);
      world = m4.axisRotate(world, [0, 1, 0], r[1]); 
      world = m4.axisRotate(world, [0, 0, 1], r[2]);
      world = m4.scale(world, object.scale, object.scale, object.scale);
      const worldInverse = m4.inverse(world); 
      const worldInverseTranspose = m4.transpose(worldInverse);
      object.uniforms.u_worldViewProjection = m4.multiply(viewProj, world);
      object.uniforms.u_worldInverseTranspose = worldInverseTranspose;
      object.uniforms.u_lightWorldPositions = u_lightWorldPositions;
            
      let programInfo = object.programInfo;
      gl.useProgram(programInfo.program);

      // Setup all the needed attributes.
      gl.bindVertexArray(object.vertexArray);

      // Set the uniforms we just computed
      twgl.setUniforms(programInfo, object.uniforms);
      twgl.drawBufferInfo(gl, object.bufferInfo);
    }

    objectsToDraw.forEach(draw);

    requestAnimationFrame(drawScene);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", main);
} else {
  main();
}
