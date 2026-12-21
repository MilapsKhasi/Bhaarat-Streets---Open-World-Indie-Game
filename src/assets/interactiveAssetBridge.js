import * as THREE from 'three';

/**
 * BHAARAT STREETS — INTERACTIVE 3D ASSET BRIDGE
 *
 * Importing a 3D GLB model never automatically makes it interactive.
 * This module cleanly binds real gameplay interactions onto imported 3D assets
 * according to their registry `interactivity.type`:
 *
 *  - 'door'        : Hinged open/close swing animation + walk-through collider toggle
 *  - 'vehicle'     : Non-destructive exterior visual skin attached to existing drivable vehicle physics
 *  - 'furniture'   : Sit/stand anchor point and prompt registration
 *  - 'shop'        : Vendor counter interaction, Indian shopkeeper speech quotes & collision registration
 *  - 'computer'    : Terminal/screen UI interaction trigger
 *  - 'street_prop' : Inspect/interact world trigger
 */

export function bindAssetInteractivity(assetInstance, context = {}) {
  const entry = assetInstance?.entry;
  const iType = context.type || entry?.interactivity?.type || 'none';

  switch (iType) {
    case 'door':
      return bindInteractiveDoor(assetInstance, context);
    case 'vehicle':
      return bindInteractiveVehicleSkin(assetInstance, context);
    case 'furniture':
      return bindInteractiveFurniture(assetInstance, context);
    case 'shop':
      return bindInteractiveShopStall(assetInstance, context);
    case 'computer':
      return bindInteractiveComputer(assetInstance, context);
    case 'street_prop':
      return bindInteractiveStreetProp(assetInstance, context);
    default:
      return null;
  }
}

/**
 * 1. DOOR: Smooth hinged swing pivot + interactable prompt
 */
function bindInteractiveDoor(assetInstance, { position, rotY = 0, openAngle = Math.PI * 0.48, interactablesOut } = {}) {
  let isOpen = false;
  let currentAngle = 0;
  const hingePivot = assetInstance.group;

  const controller = {
    type: 'door',
    get isOpen() { return isOpen; },
    toggle() {
      isOpen = !isOpen;
      return isOpen;
    },
    update(dt) {
      const target = isOpen ? openAngle : 0;
      currentAngle += (target - currentAngle) * Math.min(1, dt * 8);
      hingePivot.rotation.y = rotY + currentAngle;
    }
  };

  if (interactablesOut && position) {
    interactablesOut.push({
      x: position.x,
      z: position.z,
      label: 'Open / Close Door',
      vendorName: 'Door',
      quotes: ['Door toggled!'],
      onInteract: () => controller.toggle()
    });
  }

  hingePivot.userData.interactionController = controller;
  return controller;
}

/**
 * 2. VEHICLE SKIN: Mounts normalized GLB shell inside existing vehicle `bodyGroup`,
 *    preserving wheels, steering, headlights, brake lights, indicators, suspension & E-key driving.
 */
function bindInteractiveVehicleSkin(assetInstance, { vehicleBodyGroup, proceduralShellGroup } = {}) {
  if (!vehicleBodyGroup || !assetInstance?.group) return null;

  vehicleBodyGroup.add(assetInstance.group);
  if (proceduralShellGroup) {
    proceduralShellGroup.visible = false;
  }

  const controller = {
    type: 'vehicle',
    assetId: assetInstance.id,
    detach() {
      vehicleBodyGroup.remove(assetInstance.group);
      if (proceduralShellGroup) proceduralShellGroup.visible = true;
      assetInstance.release();
    }
  };

  vehicleBodyGroup.userData.glbVehicleSkin = controller;
  return controller;
}

/**
 * 3. FURNITURE: Registers a sit/use anchor on chairs, benches, sofas
 */
function bindInteractiveFurniture(assetInstance, { position, rotY = 0, seatHeight = 0.48, label = 'Sit', interactablesOut } = {}) {
  const seatAnchor = new THREE.Vector3(
    position?.x ?? assetInstance.group.position.x,
    (position?.y ?? assetInstance.group.position.y) + seatHeight,
    position?.z ?? assetInstance.group.position.z
  );

  const controller = {
    type: 'furniture',
    seatAnchor,
    seatYaw: rotY,
    occupied: false
  };

  if (interactablesOut) {
    interactablesOut.push({
      x: seatAnchor.x,
      z: seatAnchor.z,
      label,
      vendorName: assetInstance.entry?.name || 'Seating',
      quotes: ['Taking a quick rest on the seat.'],
      interactionController: controller
    });
  }

  assetInstance.group.userData.interactionController = controller;
  return controller;
}

/**
 * 4. SHOP / MARKET STALL: Connects GLB Indian storefront to vendor dialogue & collision
 */
function bindInteractiveShopStall(
  assetInstance,
  {
    worldX = 0,
    worldZ = 0,
    rotY = 0,
    shopName = 'Desi Kirana & Spice Stall',
    vendorName = 'Ramesh Kirana Wala',
    quotes = [
      'Namaste bhaiya! Taaza masale, chai patti aur namkeen sab mil jayega!',
      'Ek number quality saman hai — Bhaarat Streets ka sabse purana dukaan!',
      'Chai, biscuit, aata, daal — boliye kya pack kar doon?'
    ],
    interactablesOut,
    collidersOut
  } = {}
) {
  const frontOff = new THREE.Vector3(0, 0, 2.35).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
  const interactEntry = {
    x: worldX + frontOff.x,
    z: worldZ + frontOff.z,
    label: `Talk to ${vendorName} (${shopName})`,
    vendorName,
    quotes
  };

  if (interactablesOut) interactablesOut.push(interactEntry);
  if (collidersOut) {
    const colRadius = assetInstance.entry?.collision?.radius ?? 2.15;
    collidersOut.push({ x: worldX, z: worldZ, radius: colRadius });
  }

  const controller = {
    type: 'shop',
    shopName,
    vendorName,
    interactEntry
  };

  assetInstance.group.userData.interactionController = controller;
  return controller;
}

/**
 * 5. COMPUTER / TERMINAL: Binds screen UI interaction hook
 */
function bindInteractiveComputer(assetInstance, { position, label = 'Use Computer Terminal', onOpenTerminal, interactablesOut } = {}) {
  const controller = {
    type: 'computer',
    active: false,
    use() {
      this.active = !this.active;
      if (typeof onOpenTerminal === 'function') onOpenTerminal(this.active);
    }
  };

  if (interactablesOut && position) {
    interactablesOut.push({
      x: position.x,
      z: position.z,
      label,
      vendorName: 'Desktop Terminal',
      quotes: ['Bhaarat Streets City Network terminal online.'],
      onInteract: () => controller.use()
    });
  }

  assetInstance.group.userData.interactionController = controller;
  return controller;
}

/**
 * 6. STREET PROP: Generic inspect/use urban facility hook
 */
function bindInteractiveStreetProp(assetInstance, { position, label = 'Inspect Object', quotes = ['Authentic Indian street infrastructure.'], interactablesOut } = {}) {
  const controller = { type: 'street_prop' };
  if (interactablesOut && position) {
    interactablesOut.push({
      x: position.x,
      z: position.z,
      label,
      vendorName: assetInstance.entry?.name || 'Street Object',
      quotes
    });
  }
  assetInstance.group.userData.interactionController = controller;
  return controller;
}
