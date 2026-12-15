# SmartCare nurse portal

The portal currently runs with simulated patient data. It is not connected to a
bed sensor or a clinical backend.

## Run with Docker Compose

Build and start the portal:

```sh
docker compose up --build -d
```

Open [http://localhost:8080](http://localhost:8080). To stop it:

```sh
docker compose down
```

To build and run the image without Compose:

```sh
docker build -t smart-care .
docker run --rm -p 8080:80 smart-care
```
