package com.netstar.launcher;

import org.json.JSONObject;

import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Finds NetStar Launcher on this Wi-Fi without an address typed in. It is the same UDP probe NetStar
 * Remote uses: one small packet on port 8786, answered by the computer's phone server with its name
 * and port (see electron/netstar-remote.js in this repository). Nothing secret travels.
 */
final class Discovery {
    static final int PORT = 8786;
    private static final String PROBE = "NETSTAR-REMOTE/1";
    private static final int WAIT_MS = 2500;

    /** One computer that answered, and the address it answered from. */
    static final class Found {
        final String address;
        final String name;

        Found(String address, String name) {
            this.address = address;
            this.name = name;
        }
    }

    private Discovery() {}

    /** Blocking, about two and a half seconds. Call it off the main thread. */
    static List<Found> find() {
        Map<String, Found> found = new LinkedHashMap<>();
        DatagramSocket socket = null;
        try {
            socket = new DatagramSocket();
            socket.setBroadcast(true);
            socket.setSoTimeout(300);
            byte[] probe = PROBE.getBytes("UTF-8");
            for (InetAddress target : targets()) {
                try {
                    socket.send(new DatagramPacket(probe, probe.length, target, PORT));
                } catch (Exception ignored) {
                    // One interface that will not take the probe costs only that interface.
                }
            }
            long deadline = System.currentTimeMillis() + WAIT_MS;
            byte[] buffer = new byte[1024];
            while (System.currentTimeMillis() < deadline && !socket.isClosed()) {
                DatagramPacket packet = new DatagramPacket(buffer, buffer.length);
                try {
                    socket.receive(packet);
                } catch (Exception timeout) {
                    continue;
                }
                Found answer = read(packet);
                if (answer != null && !found.containsKey(answer.address)) found.put(answer.address, answer);
            }
        } catch (Exception ignored) {
            // No network, no discovery: the caller still reports that no computer answered.
        } finally {
            if (socket != null) {
                try {
                    socket.close();
                } catch (Exception ignored) {
                    // Already closed.
                }
            }
        }
        return new ArrayList<>(found.values());
    }

    // The global broadcast and every interface's own: some routers drop one and pass the other.
    private static List<InetAddress> targets() {
        List<InetAddress> list = new ArrayList<>();
        try {
            list.add(InetAddress.getByName("255.255.255.255"));
        } catch (Exception ignored) {
            // No global broadcast address on this network.
        }
        try {
            for (NetworkInterface card : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!card.isUp() || card.isLoopback()) continue;
                for (InterfaceAddress entry : card.getInterfaceAddresses()) {
                    InetAddress broadcast = entry.getBroadcast();
                    if (broadcast != null && !list.contains(broadcast)) list.add(broadcast);
                }
            }
        } catch (Exception ignored) {
            // Interface list unavailable: the global broadcast above is still tried.
        }
        return list;
    }

    private static Found read(DatagramPacket packet) {
        try {
            String text = new String(packet.getData(), 0, packet.getLength(), "UTF-8").trim();
            if (!text.startsWith("{")) return null;
            JSONObject answer = new JSONObject(text);
            if (!"netstar-remote".equals(answer.optString("t"))) return null;
            int port = answer.optInt("port", 8787);
            String host = packet.getAddress().getHostAddress();
            String name = answer.optString("name", "").trim();
            return new Found("http://" + host + ":" + port + "/", name.isEmpty() ? host : name);
        } catch (Exception notOurs) {
            return null;
        }
    }
}
