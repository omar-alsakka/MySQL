# ERD and Schema

## Part 1: Musicana Records

```mermaid
erDiagram
    MUSICIAN {
        int id PK
        varchar name
        varchar street
        varchar city
        varchar phone
    }
    INSTRUMENT {
        int id PK
        varchar name UK
        varchar musical_key
    }
    ALBUM {
        int album_id PK
        varchar title UK
        date copyright_date
        int musician_id FK
    }
    SONG {
        int id PK
        varchar title UK
        varchar author
        int album_id FK
    }
    MUSICIAN_INSTRUMENT {
        int musician_id PK, FK
        int instrument_id PK, FK
    }
    MUSICIAN_SONG {
        int musician_id PK, FK
        int song_id PK, FK
    }
    MUSICIAN ||--o{ ALBUM : produces
    ALBUM ||--o{ SONG : contains
    MUSICIAN ||--o{ MUSICIAN_INSTRUMENT : plays
    INSTRUMENT ||--o{ MUSICIAN_INSTRUMENT : used_by
    MUSICIAN ||--o{ MUSICIAN_SONG : performs
    SONG ||--o{ MUSICIAN_SONG : performed_by
```

- One musician can produce many albums; each album has one producer stored in `Album.musician_id`.
- Each song belongs to one album; `Song.album_id` is its foreign key.
- Musicians and instruments have a many-to-many relationship through `MusicianInstrument`.
- Musicians and songs have a many-to-many performance relationship through `MusicianSong`.
- `Instrument.name`, `Album.title`, and `Song.title` are unique.

## Part 2: User and Product Mapping

`UserPhone` stores phone numbers separately because a user can have multiple phone numbers. A product belongs to one user, and one user can own many products.

```mermaid
erDiagram
    USER {
        int id PK
        varchar firstName
        varchar lastName
        varchar email UK
        varchar role
        varchar password
    }
    USER_PHONE {
        int user_id PK, FK
        varchar phone PK
    }
    PRODUCT {
        int id PK
        varchar name
        int stock
        decimal price
        boolean isDeleted
        int user_id FK
    }
    USER ||--o{ USER_PHONE : has
    USER ||--o{ PRODUCT : owns
```

```sql
CREATE TABLE `User` (
    id INT AUTO_INCREMENT PRIMARY KEY,
    firstName VARCHAR(100) NOT NULL,
    lastName VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    role VARCHAR(50) NOT NULL,
    password VARCHAR(255) NOT NULL
);

CREATE TABLE UserPhone (
    user_id INT NOT NULL,
    phone VARCHAR(30) NOT NULL,
    PRIMARY KEY (user_id, phone),
    FOREIGN KEY (user_id) REFERENCES `User`(id)
);

CREATE TABLE Product (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    stock INT NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    isDeleted BOOLEAN NOT NULL DEFAULT FALSE,
    user_id INT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES `User`(id)
);
```
