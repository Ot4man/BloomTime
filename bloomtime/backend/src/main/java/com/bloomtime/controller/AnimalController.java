package com.bloomtime.controller;

import com.bloomtime.service.PersonalGardenService;
import com.bloomtime.service.PersonalGardenService.AnimalAction;
import com.bloomtime.service.PersonalGardenService.GardenSnapshot;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/animals/{id}")
public class AnimalController {
    private final PersonalGardenService gardens;

    public AnimalController(PersonalGardenService gardens) {
        this.gardens = gardens;
    }

    public record Position(@NotNull Long gardenId, @NotNull Long revision,
                           @NotNull Integer row, @NotNull Integer col) {}
    public record Name(@NotBlank @Size(max = 40) String customName, Long gardenId, Long revision) {}

    @PostMapping("/placement")
    public GardenSnapshot place(@AuthenticationPrincipal Long userId, @PathVariable long id,
                                @Valid @RequestBody Position position) {
        return position(userId, id, AnimalAction.PLACE, position);
    }

    @PatchMapping("/placement")
    public GardenSnapshot move(@AuthenticationPrincipal Long userId, @PathVariable long id,
                               @Valid @RequestBody Position position) {
        return position(userId, id, AnimalAction.MOVE, position);
    }

    private GardenSnapshot position(long userId, long id, AnimalAction action, Position position) {
        return gardens.changeAnimal(userId, id, action, position.gardenId(), position.revision(),
                position.row(), position.col(), null);
    }

    @DeleteMapping("/placement")
    public GardenSnapshot release(@AuthenticationPrincipal Long userId, @PathVariable long id,
                                  @RequestParam long gardenId, @RequestParam long revision) {
        return gardens.changeAnimal(userId, id, AnimalAction.RETURN, gardenId, revision, null, null, null);
    }

    @PatchMapping("/name")
    public ResponseEntity<GardenSnapshot> rename(@AuthenticationPrincipal Long userId, @PathVariable long id,
                                                 @Valid @RequestBody Name name) {
        var snapshot = gardens.changeAnimal(userId, id, AnimalAction.RENAME, name.gardenId(), name.revision(),
                null, null, name.customName());
        return snapshot == null ? ResponseEntity.noContent().build() : ResponseEntity.ok(snapshot);
    }
}
