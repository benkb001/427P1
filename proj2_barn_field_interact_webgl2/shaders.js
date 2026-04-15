"use strict";

var vertexShaderSource = `#version 300 es

// an attribute is an input (in) to a vertex shader.
// It will receive data from a buffer
in vec4 a_position;
in vec3 a_normal;
in vec2 a_texcoord;

uniform vec3 u_lightWorldPositions[3];

uniform mat4 u_world;
uniform mat4 u_worldViewProjection;
uniform mat4 u_worldInverseTranspose;

// varyings to pass values to the fragment shader
out vec3 v_normal;
out vec3 v_surfaceToLights[3];
out vec3 v_position;
out vec2 v_texcoord;

// all shaders have a main function
void main() {
  // Multiply the position by the matrix.
  gl_Position = u_worldViewProjection * a_position;
  v_position = vec3(gl_Position[0], gl_Position[1], gl_Position[2]);
  v_texcoord = a_texcoord;

  // orient the normals and pass to the fragment shader
  v_normal = mat3(u_worldInverseTranspose) * a_normal;

  // compute the world position of the surfoace
  vec3 surfaceWorldPosition = (u_world * a_position).xyz;

  // compute the vector of the surface to the light
  // and pass it to the fragment shader
  for (int i = 0; i < 3; i++) {
    v_surfaceToLights[i] = u_lightWorldPositions[i] - surfaceWorldPosition;
  }
}
`;

//THE THREE FRAGMENT SHADERS FULFILL REQUIREMENT 3.B, 
//HAVING DIFFERENT SHADERS FOR DIFFERENT OBJECTS

//THE FIRST SHADER ALSO FULFILLS THE REQUIREMENT 3.C, 
//DRAWING TEXTURES
var fragmentShaderSource = `#version 300 es

precision highp float;

// Passed in and varied from the vertex shader.
in vec3 v_normal;
in vec3 v_surfaceToLights[3];
in vec2 v_texcoord;

uniform vec4 u_color;
uniform sampler2D u_texture;

// we need to declare an output for the fragment shader
out vec4 outColor;

void main() {
  vec3 normal = normalize(v_normal);
  float light = 0.0;

  for (int i = 0; i < 3; i++) {
    vec3 v_surfaceToLight = v_surfaceToLights[i];
    vec3 surfaceToLightDirection = normalize(v_surfaceToLight);
    light += max(0.0, dot(normal, surfaceToLightDirection));
  }

  light = min(1.0, light);

  outColor = texture(u_texture, v_texcoord);
  outColor.rgb *= light;
}
`;

var fs2 = `#version 300 es

precision highp float;

// Passed in and varied from the vertex shader.
in vec3 v_normal;
in vec3 v_surfaceToLights[3];

uniform vec4 u_color;

// we need to declare an output for the fragment shader
out vec4 outColor;

void main() {
  vec3 normal = normalize(v_normal);
  float light = 0.0;

  for (int i = 0; i < 3; i++) {
    vec3 v_surfaceToLight = v_surfaceToLights[i];
    vec3 surfaceToLightDirection = normalize(v_surfaceToLight);
    light += max(0.0, dot(normal, surfaceToLightDirection));
  }

  light = min(1.0, light);

  outColor = u_color;
  vec3 halfNorm = normal * 0.5;
  halfNorm[0] = max(0.0, halfNorm[0]);
  halfNorm[1] = max(0.0, halfNorm[1]);
  halfNorm[2] = max(0.0, halfNorm[2]);
  vec4 normColor = vec4(halfNorm[0], halfNorm[1], halfNorm[2], 1.0);
  outColor = (outColor + normColor) * 0.5; 
  outColor.rgb *= light;
}
`;

var fs3 = `#version 300 es

precision highp float;

// Passed in and varied from the vertex shader.
in vec3 v_normal;
in vec3 v_surfaceToLights[3];
in vec3 v_position;

uniform vec4 u_color;

// we need to declare an output for the fragment shader
out vec4 outColor;

void main() {
  vec3 normal = normalize(v_normal);
  float light = 0.0;

  for (int i = 0; i < 3; i++) {
    vec3 v_surfaceToLight = v_surfaceToLights[i];
    vec3 surfaceToLightDirection = normalize(v_surfaceToLight);
    light += max(0.0, dot(normal, surfaceToLightDirection));
  }

  light = min(1.0, light);

  outColor = u_color;
  float modx = mod(v_position[0], 2.0);
  float mody = mod(v_position[1], 2.0);

  if (modx < 1.0 || mody < 1.0) {
    outColor = vec4(1, 1, 1, 1);
  }
  outColor.rgb *= light;
}
`;